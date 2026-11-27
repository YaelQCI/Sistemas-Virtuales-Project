import { INestApplication } from '@nestjs/common';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { CleanDatabase, createCleanDatabase } from './support/database';

describe('Ruta de salud (e2e, API HTTP + PostgreSQL real)', () => {
  let database: CleanDatabase;
  let app: INestApplication;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalStoragePath = process.env.FILE_STORAGE_PATH;
  // Esta prueba arma AppModule sin createTestApp, así que define su propia carpeta de PDF.
  const storageDir = mkdtempSync(join(tmpdir(), 'tutorias-e2e-health-'));

  beforeAll(async () => {
    database = await createCleanDatabase();
    process.env.DATABASE_URL = database.url;
    process.env.FILE_STORAGE_PATH = storageDir;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    await database?.drop();
    process.env.DATABASE_URL = originalDatabaseUrl;
    if (originalStoragePath === undefined) {
      delete process.env.FILE_STORAGE_PATH;
    } else {
      process.env.FILE_STORAGE_PATH = originalStoragePath;
    }
    rmSync(storageDir, { recursive: true, force: true });
  });

  it('GET /health responde 200 y estado ok cuando la base de datos está disponible', async () => {
    const response = await request(app.getHttpServer()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('GET /health responde 503 con mensaje en español cuando la base de datos no está disponible', async () => {
    await app.get(DataSource).destroy();

    const response = await request(app.getHttpServer()).get('/health');

    expect(response.status).toBe(503);
    expect(response.body.message).toBe('La base de datos no está disponible');
  });
});
