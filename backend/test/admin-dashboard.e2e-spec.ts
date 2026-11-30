import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Dashboard del admin (e2e, API HTTP + PostgreSQL real)', () => {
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

  const crearPeriodo = async (adminToken: string, name: string) => {
    const response = await http()
      .post('/periods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name, startDate: '2026-08-01', endDate: '2026-12-15' });
    return response.body.id as string;
  };

  const asignar = (token: string, body: Record<string, unknown>) =>
    http().post('/assignments').set('Authorization', `Bearer ${token}`).send(body);

  const registrar = (token: string, body: Record<string, unknown>) =>
    http().post('/tutorias').set('Authorization', `Bearer ${token}`).send(body);

  const tutoria = (periodId: string, studentId: string, contactNumber: number) => ({
    periodId,
    studentId,
    contactNumber,
    date: '2026-09-10',
    topic: 'Seguimiento',
    durationMinutes: 30,
    summary: 'Resumen de la tutoría',
  });

  const dashboardAdmin = (token: string, periodId?: string) =>
    http()
      .get('/dashboards/admin')
      .query(periodId === undefined ? {} : { periodId })
      .set('Authorization', `Bearer ${token}`);

  /**
   * Siembra un admin, dos docentes y cuatro alumnos. Asigna los cuatro alumnos
   * en el periodo: docente A tiene a1 y a2; docente B tiene a3 y a4.
   */
  const seedPeriodo = async () => {
    await testApp.seed({ email: 'admin@upslp.edu.mx', password: PASSWORD, role: UserRole.ADMIN });
    const docenteA = await testApp.seed({ email: 'docente-a@upslp.edu.mx', password: PASSWORD, role: UserRole.DOCENTE });
    const docenteB = await testApp.seed({ email: 'docente-b@upslp.edu.mx', password: PASSWORD, role: UserRole.DOCENTE });
    const alumnos = [
      await testApp.seed({ email: 'alumno-1@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO, name: 'Alumno Uno' }),
      await testApp.seed({ email: 'alumno-2@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO, name: 'Alumno Dos' }),
      await testApp.seed({ email: 'alumno-3@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO, name: 'Alumno Tres' }),
      await testApp.seed({ email: 'alumno-4@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO, name: 'Alumno Cuatro' }),
    ];
    const admin = await tokenFor('admin@upslp.edu.mx');
    const tokenA = await tokenFor('docente-a@upslp.edu.mx');
    const tokenB = await tokenFor('docente-b@upslp.edu.mx');
    return { admin, tokenA, tokenB, docenteA, docenteB, alumnos };
  };

  it('muestra la distribución global de alumnos por contactos completados del periodo', async () => {
    const { admin, tokenA, tokenB, docenteA, docenteB, alumnos } = await seedPeriodo();
    const periodId = await crearPeriodo(admin, '2026-A');
    const [a1, a2, a3, a4] = alumnos;
    await asignar(admin, { periodId, studentId: a1, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: a2, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: a3, teacherId: docenteB });
    await asignar(admin, { periodId, studentId: a4, teacherId: docenteB });
    // a1: 0 contactos; a2: 1; a3: 2; a4: 3.
    await registrar(tokenA, tutoria(periodId, a2, 1));
    await registrar(tokenB, tutoria(periodId, a3, 1));
    await registrar(tokenB, tutoria(periodId, a3, 2));
    await registrar(tokenB, tutoria(periodId, a4, 1));
    await registrar(tokenB, tutoria(periodId, a4, 2));
    await registrar(tokenB, tutoria(periodId, a4, 3));

    const response = await dashboardAdmin(admin, periodId);

    expect(response.status).toBe(200);
    expect(response.body.periodId).toBe(periodId);
    expect(response.body.distribution).toEqual([
      { completedContacts: 0, students: 1 },
      { completedContacts: 1, students: 1 },
      { completedContacts: 2, students: 1 },
      { completedContacts: 3, students: 1 },
    ]);
  });

  it('muestra el avance de cada docente con sus alumnos asignados', async () => {
    const { admin, tokenA, docenteA, docenteB, alumnos } = await seedPeriodo();
    const periodId = await crearPeriodo(admin, '2026-A');
    const [a1, a2, a3] = alumnos;
    await asignar(admin, { periodId, studentId: a1, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: a2, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: a3, teacherId: docenteB });
    await registrar(tokenA, tutoria(periodId, a1, 1));
    await registrar(tokenA, tutoria(periodId, a1, 3));

    const response = await dashboardAdmin(admin, periodId);

    expect(response.status).toBe(200);
    const teacherA = response.body.teachers.find((t: { teacherId: string }) => t.teacherId === docenteA);
    const teacherB = response.body.teachers.find((t: { teacherId: string }) => t.teacherId === docenteB);
    expect(teacherA).toEqual({
      teacherId: docenteA,
      name: 'Usuario de prueba',
      students: expect.arrayContaining([
        { studentId: a1, name: 'Alumno Uno', completedContacts: 2 },
        { studentId: a2, name: 'Alumno Dos', completedContacts: 0 },
      ]),
    });
    expect(teacherA.students).toHaveLength(2);
    expect(teacherB.students).toEqual([{ studentId: a3, name: 'Alumno Tres', completedContacts: 0 }]);
  });

  it('cambia de periodo y devuelve solo los datos de ese periodo', async () => {
    const { admin, tokenA, docenteA, alumnos } = await seedPeriodo();
    const [a1] = alumnos;
    const periodoA = await crearPeriodo(admin, '2026-A');
    await asignar(admin, { periodId: periodoA, studentId: a1, teacherId: docenteA });
    await registrar(tokenA, tutoria(periodoA, a1, 1));
    await registrar(tokenA, tutoria(periodoA, a1, 2));
    await registrar(tokenA, tutoria(periodoA, a1, 3));
    await http().post(`/periods/${periodoA}/close`).set('Authorization', `Bearer ${admin}`);
    const periodoB = await crearPeriodo(admin, '2026-B');
    await asignar(admin, { periodId: periodoB, studentId: a1, teacherId: docenteA });

    const enA = await dashboardAdmin(admin, periodoA);
    const enB = await dashboardAdmin(admin, periodoB);

    expect(enA.body.distribution[3]).toEqual({ completedContacts: 3, students: 1 });
    expect(enB.body.periodId).toBe(periodoB);
    expect(enB.body.distribution[0]).toEqual({ completedContacts: 0, students: 1 });
    expect(enB.body.distribution[3]).toEqual({ completedContacts: 3, students: 0 });
  });

  it('no permite consultar el dashboard sin un periodo válido', async () => {
    const { admin } = await seedPeriodo();

    const sinPeriodo = await dashboardAdmin(admin);
    const periodoInvalido = await dashboardAdmin(admin, 'no-es-uuid');
    const periodoInexistente = await dashboardAdmin(admin, '00000000-0000-4000-8000-000000000000');

    expect(sinPeriodo.status).toBe(400);
    expect(periodoInvalido.status).toBe(400);
    expect(periodoInexistente.status).toBe(404);
    expect(periodoInexistente.body.message).toBe('Periodo no encontrado');
  });

  it('solo el admin puede consultar el dashboard', async () => {
    const { admin, tokenA, alumnos } = await seedPeriodo();
    const periodId = await crearPeriodo(admin, '2026-A');
    const tokenAlumno = await tokenFor('alumno-1@upslp.edu.mx');

    const porDocente = await dashboardAdmin(tokenA, periodId);
    const porAlumno = await dashboardAdmin(tokenAlumno, periodId);
    const sinSesion = await http().get('/dashboards/admin').query({ periodId });

    expect(porDocente.status).toBe(403);
    expect(porAlumno.status).toBe(403);
    expect(sinSesion.status).toBe(401);
    expect(alumnos).toHaveLength(4);
  });
});
