import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Asignaciones por periodo (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.close();
  });

  const http = () => request(testApp.app.getHttpServer());

  const PASSWORD = 'Contrasena-123';

  const tokenFor = async (email: string) => {
    const response = await http().post('/auth/login').send({ email, password: PASSWORD });
    return response.body.accessToken as string;
  };

  /** Siembra admin, docentes y alumno; devuelve sus ids y el token del admin. */
  const seedPeople = async () => {
    await testApp.seed({ email: 'admin@upslp.edu.mx', password: PASSWORD, role: UserRole.ADMIN });
    const docenteA = await testApp.seed({ email: 'docente-a@upslp.edu.mx', password: PASSWORD, role: UserRole.DOCENTE });
    const docenteB = await testApp.seed({ email: 'docente-b@upslp.edu.mx', password: PASSWORD, role: UserRole.DOCENTE });
    const alumno = await testApp.seed({ email: 'alumno@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO });
    const alumnoDos = await testApp.seed({ email: 'alumno-dos@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO });
    return {
      admin: await tokenFor('admin@upslp.edu.mx'),
      docenteA,
      docenteB,
      alumno,
      alumnoDos,
    };
  };

  const crearPeriodo = async (adminToken: string) => {
    const response = await http()
      .post('/periods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '2026-A', startDate: '2026-08-01', endDate: '2026-12-15' });
    return response.body.id as string;
  };

  const asignar = (token: string, body: Record<string, unknown>) =>
    http().post('/assignments').set('Authorization', `Bearer ${token}`).send(body);

  const listar = (token: string, query: Record<string, string>) =>
    http().get('/assignments').set('Authorization', `Bearer ${token}`).query(query);

  describe('nombres en las asignaciones', () => {
    it('el alta, la lista y la reasignación devuelven los nombres del alumno y del docente', async () => {
      const { admin } = await seedPeople();
      const seedPerson = (email: string, name: string, role: UserRole) =>
        testApp.seed({ email, name, role, password: PASSWORD });
      const ana = await seedPerson('ana@upslp.edu.mx', 'Ana Alumna', UserRole.ALUMNO);
      const dora = await seedPerson('dora@upslp.edu.mx', 'Dora Docente', UserRole.DOCENTE);
      const raul = await seedPerson('raul@upslp.edu.mx', 'Raúl Docente', UserRole.DOCENTE);
      const periodId = await crearPeriodo(admin);

      const created = await asignar(admin, { periodId, studentId: ana, teacherId: dora });
      const listed = await listar(admin, { periodId });
      const reassigned = await http()
        .patch(`/assignments/${created.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ teacherId: raul });

      expect(created.body).toMatchObject({ studentName: 'Ana Alumna', teacherName: 'Dora Docente' });
      expect(listed.body).toEqual([
        expect.objectContaining({ studentName: 'Ana Alumna', teacherName: 'Dora Docente' }),
      ]);
      expect(reassigned.body).toMatchObject({ studentName: 'Ana Alumna', teacherName: 'Raúl Docente' });
    });
  });

  describe('alta de asignaciones', () => {
    it('un admin asigna un docente a un alumno dentro de un periodo abierto', async () => {
      const { admin, docenteA, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);

      const response = await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.any(String),
        periodId,
        studentId: alumno,
        teacherId: docenteA,
        studentName: 'Usuario de prueba',
        teacherName: 'Usuario de prueba',
      });
    });

    it('no permite asignar un segundo docente al mismo alumno en el mismo periodo', async () => {
      const { admin, docenteA, docenteB, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);
      await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });

      const segundo = await asignar(admin, { periodId, studentId: alumno, teacherId: docenteB });
      const listed = await listar(admin, { periodId });

      expect(segundo.status).toBe(409);
      expect(segundo.body.message).toBe('El alumno ya tiene un docente asignado en este periodo');
      expect(listed.body).toEqual([expect.objectContaining({ studentId: alumno, teacherId: docenteA })]);
    });

    it('rechaza asignar en un periodo cerrado', async () => {
      const { admin, docenteA, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);
      await http().post(`/periods/${periodId}/close`).set('Authorization', `Bearer ${admin}`);

      const response = await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe('El periodo está cerrado');
    });

    it('rechaza un alumno o docente que no corresponde al rol indicado', async () => {
      const { admin, docenteA, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);

      const docenteComoAlumno = await asignar(admin, { periodId, studentId: docenteA, teacherId: docenteA });
      const alumnoComoDocente = await asignar(admin, { periodId, studentId: alumno, teacherId: alumno });

      expect(docenteComoAlumno.status).toBe(400);
      expect(docenteComoAlumno.body.message).toBe('El alumno no es válido');
      expect(alumnoComoDocente.status).toBe(400);
      expect(alumnoComoDocente.body.message).toBe('El docente no es válido');
    });

    it('un docente o alumno no puede crear asignaciones', async () => {
      const { admin, docenteA, docenteB, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);
      const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
      const tokenAlumno = await tokenFor('alumno@upslp.edu.mx');

      const porDocente = await asignar(tokenDocente, { periodId, studentId: alumno, teacherId: docenteB });
      const porAlumno = await asignar(tokenAlumno, { periodId, studentId: alumno, teacherId: docenteA });
      const listed = await listar(admin, { periodId });

      expect(porDocente.status).toBe(403);
      expect(porAlumno.status).toBe(403);
      expect(listed.body).toEqual([]);
    });
  });

  describe('reasignación de alumnos', () => {
    it('un admin reasigna a un alumno a otro docente mientras el periodo está abierto', async () => {
      const { admin, docenteA, docenteB, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);
      const created = await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });

      const response = await http()
        .patch(`/assignments/${created.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ teacherId: docenteB });
      const listed = await listar(admin, { periodId });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        expect.objectContaining({ id: created.body.id, periodId, studentId: alumno, teacherId: docenteB }),
      );
      expect(listed.body).toEqual([expect.objectContaining({ studentId: alumno, teacherId: docenteB })]);
    });

    it('no reasigna una asignación de un periodo cerrado', async () => {
      const { admin, docenteA, docenteB, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);
      const created = await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
      await http().post(`/periods/${periodId}/close`).set('Authorization', `Bearer ${admin}`);

      const response = await http()
        .patch(`/assignments/${created.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ teacherId: docenteB });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe('El periodo está cerrado');
    });

    it('un docente no puede reasignar alumnos', async () => {
      const { admin, docenteA, docenteB, alumno } = await seedPeople();
      const periodId = await crearPeriodo(admin);
      const created = await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
      const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

      const response = await http()
        .patch(`/assignments/${created.body.id}`)
        .set('Authorization', `Bearer ${tokenDocente}`)
        .send({ teacherId: docenteB });
      const listed = await listar(admin, { periodId });

      expect(response.status).toBe(403);
      expect(listed.body).toEqual([expect.objectContaining({ teacherId: docenteA })]);
    });
  });

  describe('consulta de asignaciones por periodo', () => {
    it('un admin filtra las asignaciones de un periodo por docente o por alumno', async () => {
      const { admin, docenteA, docenteB, alumno, alumnoDos } = await seedPeople();
      const periodId = await crearPeriodo(admin);
      await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
      await asignar(admin, { periodId, studentId: alumnoDos, teacherId: docenteB });

      const todas = await listar(admin, { periodId });
      const porDocente = await listar(admin, { periodId, teacherId: docenteA });
      const porAlumno = await listar(admin, { periodId, studentId: alumnoDos });

      expect(todas.body).toHaveLength(2);
      expect(porDocente.body).toEqual([expect.objectContaining({ studentId: alumno, teacherId: docenteA })]);
      expect(porAlumno.body).toEqual([expect.objectContaining({ studentId: alumnoDos, teacherId: docenteB })]);
    });
  });
});
