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

  describe('un solo periodo abierto', () => {
    const ALREADY_OPEN = 'Ya hay un periodo abierto. Ciérrelo antes de crear otro';

    it('rechaza crear un periodo mientras haya uno abierto y lo permite después de cerrarlo', async () => {
      const adminToken = await tokenFor('admin-unico@upslp.edu.mx', UserRole.ADMIN);
      const auth = { Authorization: `Bearer ${adminToken}` };
      const first = await http().post('/periods').set(auth).send(periodBody);

      const second = await http().post('/periods').set(auth).send({ ...periodBody, name: '2026-B' });
      const list = await http().get('/periods').set(auth);
      await http().post(`/periods/${first.body.id}/close`).set(auth);
      const afterClose = await http().post('/periods').set(auth).send({ ...periodBody, name: '2026-B' });

      expect(second.status).toBe(409);
      expect(second.body.message).toBe(ALREADY_OPEN);
      expect(list.body).toHaveLength(1);
      expect(afterClose.status).toBe(201);
    });

    it('con peticiones simultáneas solo se crea un periodo', async () => {
      const adminToken = await tokenFor('admin-simultaneo@upslp.edu.mx', UserRole.ADMIN);
      const auth = { Authorization: `Bearer ${adminToken}` };

      const responses = await Promise.all(
        Array.from({ length: 8 }, (_, i) =>
          http().post('/periods').set(auth).send({ ...periodBody, name: `Simultáneo ${i}` }),
        ),
      );
      const list = await http().get('/periods').set(auth);

      expect(responses.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409, 409, 409, 409]);
      expect(responses.filter((r) => r.status === 409).map((r) => r.body.message)).toEqual(
        Array(7).fill(ALREADY_OPEN),
      );
      expect(list.body).toHaveLength(1);
    });
  });

  describe('listado de periodos', () => {
    it('un admin lista los periodos con su estado, del más reciente al más antiguo', async () => {
      const adminToken = await tokenFor('admin-lista@upslp.edu.mx', UserRole.ADMIN);
      const create = (body: object) =>
        http().post('/periods').set('Authorization', `Bearer ${adminToken}`).send(body);
      const antiguo = await create({ name: '2026-A', startDate: '2026-01-10', endDate: '2026-06-20' });
      await http().post(`/periods/${antiguo.body.id}/close`).set('Authorization', `Bearer ${adminToken}`);
      const reciente = await create({ name: '2026-B', startDate: '2026-08-01', endDate: '2026-12-15' });

      const response = await http().get('/periods').set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { id: reciente.body.id, name: '2026-B', startDate: '2026-08-01', endDate: '2026-12-15', status: 'abierto' },
        { id: antiguo.body.id, name: '2026-A', startDate: '2026-01-10', endDate: '2026-06-20', status: 'cerrado' },
      ]);
    });
  });

  describe('cierre de periodos', () => {
    it('un admin cierra un periodo abierto y el listado lo muestra como cerrado', async () => {
      const adminToken = await tokenFor('admin-cierra@upslp.edu.mx', UserRole.ADMIN);
      const created = await http().post('/periods').set('Authorization', `Bearer ${adminToken}`).send(periodBody);

      const closed = await http()
        .post(`/periods/${created.body.id}/close`)
        .set('Authorization', `Bearer ${adminToken}`);
      const list = await http().get('/periods').set('Authorization', `Bearer ${adminToken}`);

      expect(closed.status).toBe(200);
      expect(closed.body.status).toBe('cerrado');
      expect(list.body).toEqual([expect.objectContaining({ id: created.body.id, status: 'cerrado' })]);
    });

    it('un periodo cerrado no se vuelve a cerrar ni a abrir: responde 409 y conserva el estado', async () => {
      const adminToken = await tokenFor('admin-cerrado@upslp.edu.mx', UserRole.ADMIN);
      const created = await http().post('/periods').set('Authorization', `Bearer ${adminToken}`).send(periodBody);
      await http().post(`/periods/${created.body.id}/close`).set('Authorization', `Bearer ${adminToken}`);

      const again = await http()
        .post(`/periods/${created.body.id}/close`)
        .set('Authorization', `Bearer ${adminToken}`);
      const reopen = await http()
        .post(`/periods/${created.body.id}/open`)
        .set('Authorization', `Bearer ${adminToken}`);
      const list = await http().get('/periods').set('Authorization', `Bearer ${adminToken}`);

      expect(again.status).toBe(409);
      expect(again.body.message).toBe('El periodo ya está cerrado');
      expect(reopen.status).toBe(404);
      expect(list.body[0].status).toBe('cerrado');
    });

    it('cerrar un periodo inexistente responde 404 con mensaje en español', async () => {
      const adminToken = await tokenFor('admin-404@upslp.edu.mx', UserRole.ADMIN);

      const response = await http()
        .post('/periods/3f0c2a5e-9b1d-4c7e-8a3f-1d2e3f4a5b6c/close')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Periodo no encontrado');
    });
  });

  describe('permisos de gestión de periodos', () => {
    it('alumnos y docentes consultan los periodos, pero no los crean ni los cierran', async () => {
      const adminToken = await tokenFor('admin-permisos@upslp.edu.mx', UserRole.ADMIN);
      const created = await http().post('/periods').set('Authorization', `Bearer ${adminToken}`).send(periodBody);

      for (const role of [UserRole.ALUMNO, UserRole.DOCENTE]) {
        const token = await tokenFor(`${role}-permisos@upslp.edu.mx`, role);

        const create = await http().post('/periods').set('Authorization', `Bearer ${token}`).send(periodBody);
        const list = await http().get('/periods').set('Authorization', `Bearer ${token}`);
        const close = await http()
          .post(`/periods/${created.body.id}/close`)
          .set('Authorization', `Bearer ${token}`);

        expect(create.status).toBe(403);
        expect(list.status).toBe(200);
        expect(list.body).toEqual([{ id: created.body.id, ...periodBody, status: 'abierto' }]);
        expect(close.status).toBe(403);
        expect(close.body.message).toBe('No tiene permiso para realizar esta acción');
      }

      const after = await http().get('/periods').set('Authorization', `Bearer ${adminToken}`);
      expect(after.body).toEqual([expect.objectContaining({ id: created.body.id, status: 'abierto' })]);
    });

    it('sin sesión no se puede consultar ni gestionar periodos', async () => {
      const response = await http().get('/periods');

      expect(response.status).toBe(401);
    });
  });
});
