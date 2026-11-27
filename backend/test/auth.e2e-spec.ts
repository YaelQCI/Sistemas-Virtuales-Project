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

  it('credenciales incorrectas responden con el mismo mensaje, sin revelar si falló el correo o la contraseña', async () => {
    await testApp.seed({ email: 'docente@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.DOCENTE });

    const wrongPassword = await login('docente@upslp.edu.mx', 'otra-contrasena');
    const unknownEmail = await login('nadie@upslp.edu.mx', 'Contrasena-123');

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe('Correo o contraseña incorrectos');
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
    expect(wrongPassword.body.accessToken).toBeUndefined();
  });

  it('una cuenta desactivada no puede iniciar sesión, aunque la contraseña sea correcta, y recibe el mismo mensaje', async () => {
    await testApp.seed({ email: 'baja@upslp.edu.mx', password: 'Contrasena-123', active: false });

    const response = await login('baja@upslp.edu.mx', 'Contrasena-123');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Correo o contraseña incorrectos');
  });
});
