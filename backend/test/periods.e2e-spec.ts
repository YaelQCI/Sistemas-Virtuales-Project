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

    it('rechaza un periodo cuya fecha de fin no es posterior a la de inicio, con mensaje en español', async () => {
      const adminToken = await tokenFor('admin-fechas@upslp.edu.mx', UserRole.ADMIN);

      const sameDay = await http()
        .post('/periods')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...periodBody, startDate: '2026-08-01', endDate: '2026-08-01' });
      const before = await http()
        .post('/periods')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...periodBody, startDate: '2026-08-01', endDate: '2026-07-31' });

      expect(sameDay.status).toBe(400);
      expect(sameDay.body.message).toEqual(['La fecha de fin debe ser posterior a la de inicio']);
      expect(before.status).toBe(400);
      expect(before.body.message).toEqual(['La fecha de fin debe ser posterior a la de inicio']);
    });

    it('rechaza fechas con formato inválido', async () => {
      const adminToken = await tokenFor('admin-formato@upslp.edu.mx', UserRole.ADMIN);

      const response = await http()
        .post('/periods')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...periodBody, startDate: '01/08/2026' });

      expect(response.status).toBe(400);
      expect(response.body.message).toEqual(expect.arrayContaining(['La fecha de inicio no es válida']));
    });
  });

  describe('listado de periodos', () => {
    it('un admin lista los periodos con su estado, del más reciente al más antiguo', async () => {
      const adminToken = await tokenFor('admin-lista@upslp.edu.mx', UserRole.ADMIN);
      const create = (body: object) =>
        http().post('/periods').set('Authorization', `Bearer ${adminToken}`).send(body);
      const antiguo = await create({ name: '2026-A', startDate: '2026-01-10', endDate: '2026-06-20' });
      const reciente = await create({ name: '2026-B', startDate: '2026-08-01', endDate: '2026-12-15' });

      const response = await http().get('/periods').set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { id: reciente.body.id, name: '2026-B', startDate: '2026-08-01', endDate: '2026-12-15', status: 'abierto' },
        { id: antiguo.body.id, name: '2026-A', startDate: '2026-01-10', endDate: '2026-06-20', status: 'abierto' },
      ]);
    });
  });
});
