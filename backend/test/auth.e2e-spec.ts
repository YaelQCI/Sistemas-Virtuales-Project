import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { createTestApp, TestApp, TEST_JWT_SECRET } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Inicio de sesión (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.close();
  });

  const http = () => request(testApp.app.getHttpServer());

  const login = (email: string, password: string) =>
    http().post('/auth/login').send({ email, password });

  it('un usuario activo con credenciales correctas recibe token de acceso y de renovación', async () => {
    await testApp.seed({ email: 'alumno@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.ALUMNO });

    const response = await login('alumno@upslp.edu.mx', 'Contrasena-123');

    expect(response.status).toBe(201);
    expect(typeof response.body.accessToken).toBe('string');
    expect(typeof response.body.refreshToken).toBe('string');
  });
});
