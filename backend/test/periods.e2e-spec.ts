import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Periodos (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.close();
  });

  const http = () => request(testApp.app.getHttpServer());

  const tokenFor = async (email: string, role: UserRole) => {
    await testApp.seed({ email, password: 'Contrasena-123', role });
    const response = await http().post('/auth/login').send({ email, password: 'Contrasena-123' });
    return response.body.accessToken as string;
  };

  const periodBody = {
    name: '2026-A',
    startDate: '2026-08-01',
    endDate: '2026-12-15',
  };

  describe('alta de periodos', () => {
    it('un admin crea un periodo con fecha de inicio y fin, abierto por defecto', async () => {
      const adminToken = await tokenFor('admin@upslp.edu.mx', UserRole.ADMIN);

      const response = await http()
        .post('/periods')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(periodBody);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.any(String),
        name: '2026-A',
        startDate: '2026-08-01',
        endDate: '2026-12-15',
        status: 'abierto',
      });
    });
  });
});
