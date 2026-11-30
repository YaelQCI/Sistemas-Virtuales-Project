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

  /** Deja la base como antes de la regla, con periodos que entonces podían quedar abiertos a la vez. */
  async function seedOldDatabase(): Promise<void> {
    const old = new DataSource({
      type: 'postgres',
      url: database.url,
      migrations: [CreateUsers1769000000000, CreatePeriods1769100000000],
    });
    await old.initialize();
    await old.runMigrations();
    await old.query(`
      INSERT INTO "periods" ("name", "start_date", "end_date", "status") VALUES
        ('2025-B', '2025-08-01', '2025-12-15', 'abierto'),
        ('2026-B', '2026-08-01', '2026-12-15', 'abierto'),
        ('2026-A', '2026-01-10', '2026-06-20', 'abierto')`);
    await old.destroy();
  }

  it('arranca y deja abierto solo el periodo que empieza más tarde', async () => {
    await seedOldDatabase();
    process.env.DATABASE_URL = database.url;
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.FILE_STORAGE_PATH = storageDir;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const credentials = { email: 'admin@upslp.edu.mx', password: 'Contrasena-123' };
    await app.get(UsersService).create({ ...credentials, name: 'Admin', role: UserRole.ADMIN, active: true });
    const http = request(app.getHttpServer());
    const login = await http.post('/auth/login').send(credentials);
    const list = await request(app.getHttpServer())
      .get('/periods')
      .set('Authorization', `Bearer ${login.body.accessToken}`);

    expect(list.body.map((p: { name: string; status: string }) => [p.name, p.status])).toEqual([
      ['2026-B', 'abierto'],
      ['2026-A', 'cerrado'],
      ['2025-B', 'cerrado'],
    ]);
  });
});
