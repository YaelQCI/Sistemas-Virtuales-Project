import request from 'supertest';
import { resolvePort } from '../src/app.setup';
import { createTestApp, TestApp } from './support/app';

describe('Configuración por defecto (e2e)', () => {
  it('el backend no usa el puerto 3000 del frontend; PORT permite cambiarlo', () => {
    expect(resolvePort({})).toBe(3001);
    expect(resolvePort({ PORT: '4000' })).toBe(4000);
  });

  describe('CORS', () => {
    let testApp: TestApp;
    const previousOrigin = process.env.FRONTEND_ORIGIN;

    beforeAll(async () => {
      delete process.env.FRONTEND_ORIGIN;
      testApp = await createTestApp();
    });

    afterAll(async () => {
      await testApp.close();
      if (previousOrigin !== undefined) process.env.FRONTEND_ORIGIN = previousOrigin;
    });

    it('acepta peticiones del frontend en su puerto por defecto', async () => {
      const response = await request(testApp.app.getHttpServer())
        .options('/auth/me')
        .set('Origin', 'http://localhost:3000')
        .set('Access-Control-Request-Method', 'GET')
        .set('Access-Control-Request-Headers', 'authorization');

      expect(response.status).toBe(204);
      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    });
  });
});
