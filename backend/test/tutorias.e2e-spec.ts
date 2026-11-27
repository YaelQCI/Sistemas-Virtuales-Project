import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Registro de tutorías (e2e, API HTTP + PostgreSQL real)', () => {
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

  /** Siembra admin, docentes y alumnos; devuelve sus ids. */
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

  const registrar = (token: string, body: Record<string, unknown>) =>
    http().post('/tutorias').set('Authorization', `Bearer ${token}`).send(body);

  const tutoriaValida = (periodId: string, studentId: string, overrides: Record<string, unknown> = {}) => ({
    periodId,
    studentId,
    contactNumber: 1,
    date: '2026-09-10',
    topic: 'Seguimiento de carga académica',
    durationMinutes: 45,
    summary: 'Se revisaron las materias reprobadas y el plan de regularización.',
    ...overrides,
  });

  it('un docente registra una tutoría de un alumno asignado a él en un periodo abierto', async () => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const response = await registrar(tokenDocente, tutoriaValida(periodId, alumno));

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      periodId,
      studentId: alumno,
      teacherId: docenteA,
      contactNumber: 1,
      date: '2026-09-10',
      topic: 'Seguimiento de carga académica',
      durationMinutes: 45,
      summary: 'Se revisaron las materias reprobadas y el plan de regularización.',
    });
  });

  it('un docente no puede registrar tutorías de alumnos que no tiene asignados', async () => {
    const { admin, docenteA, docenteB, alumno, alumnoDos } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteB });
    await asignar(admin, { periodId, studentId: alumnoDos, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const ajeno = await registrar(tokenDocente, tutoriaValida(periodId, alumno));
    const sinAsignar = await registrar(tokenDocente, tutoriaValida(periodId, alumno, { contactNumber: 2 }));

    expect(ajeno.status).toBe(403);
    expect(sinAsignar.status).toBe(403);
    expect(ajeno.body.message).toBe('El alumno no está asignado a este docente en el periodo');
  });

  it('no permite registrar tutorías de un alumno sin asignación en el periodo', async () => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const response = await registrar(tokenDocente, tutoriaValida(periodId, alumno));

    expect(response.status).toBe(403);
  });

  it.each([
    ['falta', undefined],
    ['es 0', 0],
    ['es 4', 4],
    ['no es numérico', 'uno'],
    ['es decimal', 1.5],
  ])('rechaza el número de contacto cuando %s', async (_descripcion, contactNumber) => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    const body: Record<string, unknown> = tutoriaValida(periodId, alumno);
    if (contactNumber === undefined) {
      delete body.contactNumber;
    } else {
      body.contactNumber = contactNumber;
    }

    const response = await registrar(tokenDocente, body);

    expect(response.status).toBe(400);
    expect(response.body.message).toEqual(
      expect.arrayContaining([expect.stringMatching(/contacto/i)]),
    );
  });

  it.each([1, 2, 3])('acepta el contacto %i como número válido', async (contactNumber) => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const response = await registrar(tokenDocente, tutoriaValida(periodId, alumno, { contactNumber }));

    expect(response.status).toBe(201);
    expect(response.body.contactNumber).toBe(contactNumber);
  });

  it('no permite registrar dos veces el mismo contacto para un alumno en el mismo periodo', async () => {
    const { admin, docenteA, alumno, alumnoDos } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    await asignar(admin, { periodId, studentId: alumnoDos, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    await registrar(tokenDocente, tutoriaValida(periodId, alumno, { contactNumber: 2 }));

    const repetido = await registrar(tokenDocente, tutoriaValida(periodId, alumno, { contactNumber: 2 }));
    const otroContacto = await registrar(tokenDocente, tutoriaValida(periodId, alumno, { contactNumber: 3 }));
    const otroAlumno = await registrar(tokenDocente, tutoriaValida(periodId, alumnoDos, { contactNumber: 2 }));

    expect(repetido.status).toBe(409);
    expect(repetido.body.message).toBe('Ya existe una tutoría con ese contacto para el alumno en este periodo');
    expect(otroContacto.status).toBe(201);
    expect(otroAlumno.status).toBe(201);
  });

  it('rechaza registrar una tutoría en un periodo cerrado', async () => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    await http().post(`/periods/${periodId}/close`).set('Authorization', `Bearer ${admin}`);
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const response = await registrar(tokenDocente, tutoriaValida(periodId, alumno));

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('El periodo está cerrado');
  });

  it('el admin y el alumno no pueden registrar tutorías', async () => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    const tokenAlumno = await tokenFor('alumno@upslp.edu.mx');

    const porAdmin = await registrar(admin, tutoriaValida(periodId, alumno));
    const porAlumno = await registrar(tokenAlumno, tutoriaValida(periodId, alumno));

    expect(porAdmin.status).toBe(403);
    expect(porAlumno.status).toBe(403);
  });
});
