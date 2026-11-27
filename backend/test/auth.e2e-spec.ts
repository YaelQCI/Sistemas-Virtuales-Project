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

  describe('rutas protegidas', () => {
    it('rechaza peticiones sin token con un mensaje en español', async () => {
      const response = await http().get('/auth/me');

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Se requiere iniciar sesión para continuar');
    });

    it('rechaza un token de acceso vencido', async () => {
      await testApp.seed({ email: 'vencido@upslp.edu.mx', password: 'Contrasena-123' });
      const jwt = testApp.app.get(JwtService);
      const expired = await jwt.signAsync(
        {
          sub: 'cualquiera',
          role: UserRole.ALUMNO,
          type: 'access',
          exp: Math.floor(Date.now() / 1000) - 60,
        },
        { secret: TEST_JWT_SECRET },
      );

      const response = await http().get('/auth/me').set('Authorization', `Bearer ${expired}`);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('La sesión no es válida o ha expirado. Inicie sesión de nuevo');
    });

    it('acepta el token de acceso y devuelve el usuario autenticado sin el hash de contraseña', async () => {
      await testApp.seed({
        email: 'admin@upslp.edu.mx',
        password: 'Contrasena-123',
        name: 'Ana Admin',
        role: UserRole.ADMIN,
      });
      const { body } = await login('admin@upslp.edu.mx', 'Contrasena-123');

      const response = await http().get('/auth/me').set('Authorization', `Bearer ${body.accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: expect.any(String),
        email: 'admin@upslp.edu.mx',
        name: 'Ana Admin',
        role: 'admin',
      });
    });

    it('no acepta el token de renovación como si fuera de acceso', async () => {
      await testApp.seed({ email: 'renovacion@upslp.edu.mx', password: 'Contrasena-123' });
      const { body } = await login('renovacion@upslp.edu.mx', 'Contrasena-123');

      const response = await http().get('/auth/me').set('Authorization', `Bearer ${body.refreshToken}`);

      expect(response.status).toBe(401);
    });
  });

  it('una cuenta desactivada no puede iniciar sesión, aunque la contraseña sea correcta, y recibe el mismo mensaje', async () => {
    await testApp.seed({ email: 'baja@upslp.edu.mx', password: 'Contrasena-123', active: false });

    const response = await login('baja@upslp.edu.mx', 'Contrasena-123');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Correo o contraseña incorrectos');
  });
});
