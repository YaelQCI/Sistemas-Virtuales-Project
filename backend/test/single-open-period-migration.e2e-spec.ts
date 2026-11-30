import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { CreateUsers1769000000000 } from '../src/migrations/1769000000000-CreateUsers';
import { CreatePeriods1769100000000 } from '../src/migrations/1769100000000-CreatePeriods';
import { UserRole } from '../src/users/user-role.enum';
import { UsersService } from '../src/users/users.service';
import { TEST_JWT_SECRET } from './support/app';
import { CleanDatabase, createCleanDatabase } from './support/database';

describe('Migración a un solo periodo abierto (e2e, base con datos previos)', () => {
  const previousEnv = { ...process.env };
  let database: CleanDatabase;
  let storageDir: string;
  let app: INestApplication | undefined;

  beforeEach(async () => {
    database = await createCleanDatabase();
    storageDir = mkdtempSync(join(tmpdir(), 'tutorias-e2e-migration-'));
  });

  afterEach(async () => {
    await app?.close();
    await database.drop();
    process.env = { ...previousEnv };
    rmSync(storageDir, { recursive: true, force: true });
  });

  /** Periodo cuyas fechas se expresan en días respecto a hoy. */
  type OldPeriod = { name: string; start: number; end: number };

  /** Deja la base como antes de la regla, con periodos que entonces podían quedar abiertos a la vez. */
  async function seedOldDatabase(periods: OldPeriod[]): Promise<void> {
    const old = new DataSource({
      type: 'postgres',
      url: database.url,
      migrations: [CreateUsers1769000000000, CreatePeriods1769100000000],
    });
    await old.initialize();
    await old.runMigrations();
    for (const { name, start, end } of periods) {
      await old.query(
        `INSERT INTO "periods" ("name", "start_date", "end_date", "status")
         VALUES ($1, CURRENT_DATE + $2::int, CURRENT_DATE + $3::int, 'abierto')`,
        [name, start, end],
      );
    }
    await old.destroy();
  }

  /** Arranca la app (que aplica las migraciones) y devuelve el estado de cada periodo por nombre. */
  async function statusesAfterStartup(): Promise<Record<string, string>> {
    process.env.DATABASE_URL = database.url;
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.FILE_STORAGE_PATH = storageDir;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const credentials = { email: 'admin@upslp.edu.mx', password: 'Contrasena-123' };
    await app.get(UsersService).create({ ...credentials, name: 'Admin', role: UserRole.ADMIN, active: true });
    const login = await request(app.getHttpServer()).post('/auth/login').send(credentials);
    const list = await request(app.getHttpServer())
      .get('/periods')
      .set('Authorization', `Bearer ${login.body.accessToken}`);

    return Object.fromEntries(list.body.map((p: { name: string; status: string }) => [p.name, p.status]));
  }

  it('deja abierto solo el periodo que contiene la fecha de hoy, aunque haya otro que empiece después', async () => {
    await seedOldDatabase([
      { name: 'pasado', start: -400, end: -300 },
      { name: 'en curso', start: -30, end: 60 },
      { name: 'futuro', start: 90, end: 200 },
    ]);

    expect(await statusesAfterStartup()).toEqual({ pasado: 'cerrado', 'en curso': 'abierto', futuro: 'cerrado' });
  });

  it('si ninguno contiene la fecha de hoy, deja abierto el de inicio más reciente', async () => {
    await seedOldDatabase([
      { name: 'antiguo', start: -400, end: -300 },
      { name: 'reciente', start: -200, end: -100 },
      { name: 'intermedio', start: -290, end: -210 },
    ]);

    expect(await statusesAfterStartup()).toEqual({
      antiguo: 'cerrado',
      reciente: 'abierto',
      intermedio: 'cerrado',
    });
  });
});
