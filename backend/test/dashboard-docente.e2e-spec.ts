import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Dashboard del docente (e2e, API HTTP + PostgreSQL real)', () => {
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

  /** Siembra admin, docentes y alumnos con nombre; devuelve sus ids. */
  const seedPeople = async () => {
    await testApp.seed({ email: 'admin@upslp.edu.mx', password: PASSWORD, role: UserRole.ADMIN });
    const docenteA = await testApp.seed({
      email: 'docente-a@upslp.edu.mx',
      password: PASSWORD,
      name: 'Docente A',
      role: UserRole.DOCENTE,
    });
    const docenteB = await testApp.seed({
      email: 'docente-b@upslp.edu.mx',
      password: PASSWORD,
      name: 'Docente B',
      role: UserRole.DOCENTE,
    });
    const ana = await testApp.seed({ email: 'ana@upslp.edu.mx', password: PASSWORD, name: 'Ana', role: UserRole.ALUMNO });
    const beto = await testApp.seed({ email: 'beto@upslp.edu.mx', password: PASSWORD, name: 'Beto', role: UserRole.ALUMNO });
    const carla = await testApp.seed({ email: 'carla@upslp.edu.mx', password: PASSWORD, name: 'Carla', role: UserRole.ALUMNO });
    return {
      admin: await tokenFor('admin@upslp.edu.mx'),
      docenteA,
      docenteB,
      ana,
      beto,
      carla,
    };
  };

  const crearPeriodo = async (adminToken: string, name: string, startDate: string, endDate: string) => {
    const response = await http()
      .post('/periods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name, startDate, endDate });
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
    topic: 'Seguimiento de carga académica',
    durationMinutes: 45,
    summary: 'Se revisaron las materias reprobadas.',
  });

  const dashboard = (token: string, query: string) =>
    http().get(`/dashboards/docente${query}`).set('Authorization', `Bearer ${token}`);

  it('muestra el avance de cada alumno asignado en el periodo seleccionado', async () => {
    const { admin, docenteA, ana, beto, carla } = await seedPeople();
    const periodId = await crearPeriodo(admin, '2026-A', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId, studentId: ana, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: beto, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: carla, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, tutoria(periodId, ana, 1));
    await registrar(tokenDocente, tutoria(periodId, ana, 2));
    await registrar(tokenDocente, tutoria(periodId, ana, 3));
    await registrar(tokenDocente, tutoria(periodId, beto, 1));

    const response = await dashboard(tokenDocente, `?periodId=${periodId}`);

    expect(response.status).toBe(200);
    expect(response.body.periodId).toBe(periodId);
    expect(response.body.students).toHaveLength(3);
    expect(response.body.students).toEqual(
      expect.arrayContaining([
        { studentId: ana, name: 'Ana', completedContacts: 3 },
        { studentId: beto, name: 'Beto', completedContacts: 1 },
        { studentId: carla, name: 'Carla', completedContacts: 0 },
      ]),
    );
  });

  it('lista los alumnos asignados que no tienen ninguna tutoría en el periodo', async () => {
    const { admin, docenteA, ana, beto, carla } = await seedPeople();
    const periodId = await crearPeriodo(admin, '2026-A', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId, studentId: ana, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: beto, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: carla, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, tutoria(periodId, ana, 1));

    const response = await dashboard(tokenDocente, `?periodId=${periodId}`);

    expect(response.status).toBe(200);
    expect(response.body.studentsWithoutTutorias).toHaveLength(2);
    expect(response.body.studentsWithoutTutorias).toEqual(
      expect.arrayContaining([
        { studentId: beto, name: 'Beto' },
        { studentId: carla, name: 'Carla' },
      ]),
    );
  });

  it('solo usa datos del periodo seleccionado', async () => {
    const { admin, docenteA, ana } = await seedPeople();
    const primavera = await crearPeriodo(admin, '2026-A', '2026-01-10', '2026-06-15');
    await asignar(admin, { periodId: primavera, studentId: ana, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, tutoria(primavera, ana, 1));
    await registrar(tokenDocente, tutoria(primavera, ana, 2));
    await registrar(tokenDocente, tutoria(primavera, ana, 3));
    await http().post(`/periods/${primavera}/close`).set('Authorization', `Bearer ${admin}`);
    const otono = await crearPeriodo(admin, '2026-B', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId: otono, studentId: ana, teacherId: docenteA });

    const enOtono = await dashboard(tokenDocente, `?periodId=${otono}`);
    const enPrimavera = await dashboard(tokenDocente, `?periodId=${primavera}`);

    expect(enOtono.body.students).toEqual([{ studentId: ana, name: 'Ana', completedContacts: 0 }]);
    expect(enOtono.body.studentsWithoutTutorias).toEqual([{ studentId: ana, name: 'Ana' }]);
    expect(enPrimavera.body.students).toEqual([{ studentId: ana, name: 'Ana', completedContacts: 3 }]);
    expect(enPrimavera.body.studentsWithoutTutorias).toEqual([]);
  });

  it('un docente solo ve sus propios alumnos', async () => {
    const { admin, docenteA, docenteB, ana, beto } = await seedPeople();
    const periodId = await crearPeriodo(admin, '2026-A', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId, studentId: ana, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: beto, teacherId: docenteB });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, tutoria(periodId, ana, 1));

    const response = await dashboard(tokenDocente, `?periodId=${periodId}`);

    expect(response.status).toBe(200);
    expect(response.body.students.map((s: { studentId: string }) => s.studentId)).toEqual([ana]);
    expect(response.body.studentsWithoutTutorias).toEqual([]);
  });

  it('rechaza el dashboard a roles distintos de docente', async () => {
    const { admin, docenteA, ana } = await seedPeople();
    const periodId = await crearPeriodo(admin, '2026-A', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId, studentId: ana, teacherId: docenteA });
    const tokenAlumno = await tokenFor('ana@upslp.edu.mx');

    const porAdmin = await dashboard(admin, `?periodId=${periodId}`);
    const porAlumno = await dashboard(tokenAlumno, `?periodId=${periodId}`);
    const sinSesion = await http().get(`/dashboards/docente?periodId=${periodId}`);

    expect(porAdmin.status).toBe(403);
    expect(porAlumno.status).toBe(403);
    expect(sinSesion.status).toBe(401);
  });

  it('rechaza un periodo inválido o inexistente', async () => {
    await seedPeople();
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const sinPeriodo = await dashboard(tokenDocente, '');
    const noUuid = await dashboard(tokenDocente, '?periodId=no-es-uuid');
    const inexistente = await dashboard(tokenDocente, '?periodId=00000000-0000-4000-8000-000000000000');

    expect(sinPeriodo.status).toBe(400);
    expect(noUuid.status).toBe(400);
    expect(inexistente.status).toBe(404);
    expect(inexistente.body.message).toBe('Periodo no encontrado');
  });

  it('cuenta las tutorías registradas por mes dentro del periodo', async () => {
    const { admin, docenteA, ana, beto } = await seedPeople();
    const periodId = await crearPeriodo(admin, '2026-A', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId, studentId: ana, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: beto, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, { ...tutoria(periodId, ana, 1), date: '2026-08-10' });
    await registrar(tokenDocente, { ...tutoria(periodId, ana, 2), date: '2026-08-20' });
    await registrar(tokenDocente, { ...tutoria(periodId, ana, 3), date: '2026-09-05' });
    await registrar(tokenDocente, { ...tutoria(periodId, beto, 1), date: '2026-09-12' });

    const response = await dashboard(tokenDocente, `?periodId=${periodId}`);

    expect(response.status).toBe(200);
    expect(response.body.tutoriasPorMes).toEqual([
      { month: '2026-08', count: 2 },
      { month: '2026-09', count: 2 },
    ]);
  });

  it('calcula el total de horas y el promedio por alumno asignado', async () => {
    const { admin, docenteA, ana, beto, carla } = await seedPeople();
    const periodId = await crearPeriodo(admin, '2026-A', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId, studentId: ana, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: beto, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: carla, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, { ...tutoria(periodId, ana, 1), durationMinutes: 45 });
    await registrar(tokenDocente, { ...tutoria(periodId, ana, 2), durationMinutes: 45 });
    await registrar(tokenDocente, { ...tutoria(periodId, ana, 3), durationMinutes: 45 });
    await registrar(tokenDocente, { ...tutoria(periodId, beto, 1), durationMinutes: 60 });

    const response = await dashboard(tokenDocente, `?periodId=${periodId}`);

    // 195 minutos = 3.25 h; promedio entre los 3 alumnos asignados = 1.08 h.
    expect(response.status).toBe(200);
    expect(response.body.totalHours).toBe(3.25);
    expect(response.body.averageHoursPerStudent).toBe(1.08);
  });

  it('excluye de las métricas las tutorías de otros periodos', async () => {
    const { admin, docenteA, ana } = await seedPeople();
    const primavera = await crearPeriodo(admin, '2026-A', '2026-01-10', '2026-06-15');
    await asignar(admin, { periodId: primavera, studentId: ana, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, { ...tutoria(primavera, ana, 1), date: '2026-03-10', durationMinutes: 120 });
    await http().post(`/periods/${primavera}/close`).set('Authorization', `Bearer ${admin}`);
    const otono = await crearPeriodo(admin, '2026-B', '2026-08-01', '2026-12-15');
    await asignar(admin, { periodId: otono, studentId: ana, teacherId: docenteA });
    await registrar(tokenDocente, { ...tutoria(otono, ana, 1), date: '2026-09-10', durationMinutes: 30 });

    const response = await dashboard(tokenDocente, `?periodId=${otono}`);

    expect(response.body.tutoriasPorMes).toEqual([{ month: '2026-09', count: 1 }]);
    expect(response.body.totalHours).toBe(0.5);
    expect(response.body.averageHoursPerStudent).toBe(0.5);
  });

  it('responde ceros cuando el docente no tiene alumnos asignados en el periodo', async () => {
    await seedPeople();
    const periodId = await crearPeriodo(
      await tokenFor('admin@upslp.edu.mx'),
      '2026-A',
      '2026-08-01',
      '2026-12-15',
    );
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const response = await dashboard(tokenDocente, `?periodId=${periodId}`);

    expect(response.status).toBe(200);
    expect(response.body.tutoriasPorMes).toEqual([]);
    expect(response.body.totalHours).toBe(0);
    expect(response.body.averageHoursPerStudent).toBe(0);
  });
  describe('reasignación de un alumno a mitad del periodo', () => {
    /**
     * Ana empieza con docenteA, que registra los contactos 1 y 2; el admin la reasigna
     * a docenteB; docenteB registra el contacto 3. El avance y las horas de Ana cuentan
     * para el docente asignado en el periodo, sin importar quién registró cada tutoría.
     */
    const prepararReasignacion = async () => {
      const { admin, docenteA, docenteB, ana } = await seedPeople();
      const periodId = await crearPeriodo(admin, '2026-A', '2026-08-01', '2026-12-15');
      const asignacion = await asignar(admin, { periodId, studentId: ana, teacherId: docenteA });
      const tokenA = await tokenFor('docente-a@upslp.edu.mx');
      const tokenB = await tokenFor('docente-b@upslp.edu.mx');
      await registrar(tokenA, { ...tutoria(periodId, ana, 1), date: '2026-08-10', durationMinutes: 45 });
      await registrar(tokenA, { ...tutoria(periodId, ana, 2), date: '2026-08-20', durationMinutes: 45 });

      await http()
        .patch(`/assignments/${asignacion.body.id}`)
        .set('Authorization', `Bearer ${admin}`)
        .send({ teacherId: docenteB });

      return { periodId, ana, docenteB, tokenA, tokenB };
    };

    it('el docente nuevo ve el avance del alumno con los contactos registrados por el docente anterior', async () => {
      const { periodId, ana, tokenB } = await prepararReasignacion();

      const response = await dashboard(tokenB, `?periodId=${periodId}`);

      expect(response.status).toBe(200);
      expect(response.body.students).toEqual([{ studentId: ana, name: 'Ana', completedContacts: 2 }]);
      expect(response.body.studentsWithoutTutorias).toEqual([]);
      expect(response.body.tutoriasPorMes).toEqual([{ month: '2026-08', count: 2 }]);
      expect(response.body.totalHours).toBe(1.5);
    });

    it('el docente nuevo suma a las métricas las tutorías que registra después de la reasignación', async () => {
      const { periodId, ana, tokenB } = await prepararReasignacion();
      await registrar(tokenB, { ...tutoria(periodId, ana, 3), date: '2026-09-05', durationMinutes: 60 });

      const response = await dashboard(tokenB, `?periodId=${periodId}`);

      expect(response.body.students).toEqual([{ studentId: ana, name: 'Ana', completedContacts: 3 }]);
      expect(response.body.tutoriasPorMes).toEqual([
        { month: '2026-08', count: 2 },
        { month: '2026-09', count: 1 },
      ]);
      expect(response.body.totalHours).toBe(2.5);
      expect(response.body.averageHoursPerStudent).toBe(2.5);
    });

    it('el docente anterior deja de ver al alumno reasignado y sus horas en el periodo', async () => {
      const { periodId, tokenA } = await prepararReasignacion();

      const response = await dashboard(tokenA, `?periodId=${periodId}`);

      expect(response.status).toBe(200);
      expect(response.body.students).toEqual([]);
      expect(response.body.tutoriasPorMes).toEqual([]);
      expect(response.body.totalHours).toBe(0);
    });
  });
});
