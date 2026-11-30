import { INestApplication } from '@nestjs/common';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { UsersService } from '../../src/users/users.service';
import { UserRole } from '../../src/users/user-role.enum';
import { CleanDatabase, createCleanDatabase } from './database';

export interface SeedUser {
  email: string;
  password: string;
  name?: string;
  role?: UserRole;
  active?: boolean;
}

export interface TestApp {
  app: INestApplication;
  /** Carpeta temporal donde la app guarda los PDF (FILE_STORAGE_PATH) durante la prueba. */
  storageDir: string;
  seed: (user: SeedUser) => Promise<string>;
  close: () => Promise<void>;
}

export const TEST_JWT_SECRET = 'secreto-de-prueba-largo-y-aleatorio';

/**
 * Levanta la aplicación Nest completa contra una base PostgreSQL nueva.
 * Las pruebas solo interactúan con la API HTTP; `seed` usa el servicio de
 * usuarios solo para preparar datos iniciales.
 *
 * Con `existing` usa una base ya creada (y la elimina al cerrar).
 */
export async function createTestApp(existing?: CleanDatabase): Promise<TestApp> {
  const adminDatabaseUrl = process.env.DATABASE_URL;
  const previousStoragePath = process.env.FILE_STORAGE_PATH;
  const storageDir = mkdtempSync(join(tmpdir(), 'tutorias-e2e-pdf-'));
  const database = existing ?? (await createCleanDatabase());
  process.env.DATABASE_URL = database.url;
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  process.env.FILE_STORAGE_PATH = storageDir;

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();

  return {
    app,
    storageDir,
    seed: async (user) => {
      const created = await app.get(UsersService).create({
        email: user.email,
        password: user.password,
        name: user.name ?? 'Usuario de prueba',
        role: user.role ?? UserRole.ALUMNO,
        active: user.active ?? true,
      });
      return created.id;
    },
    close: async () => {
      if (app.get(DataSource).isInitialized) {
        await app.close();
      }
      await database.drop();
      process.env.DATABASE_URL = adminDatabaseUrl;
      if (previousStoragePath === undefined) {
        delete process.env.FILE_STORAGE_PATH;
      } else {
        process.env.FILE_STORAGE_PATH = previousStoragePath;
      }
      rmSync(storageDir, { recursive: true, force: true });
    },
  };
}
