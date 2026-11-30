import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Historial del alumno (e2e, API HTTP + PostgreSQL real)', () => {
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

  /** Siembra admin, docentes y alumnos; devuelve sus ids y tokens de acceso. */
  const seedPeople = async () => {
    await testApp.seed({ email: 'admin@upslp.edu.mx', password: PASSWORD, role: UserRole.ADMIN });
    const docente = await testApp.seed({ email: 'docente@upslp.edu.mx', password: PASSWORD, role: UserRole.DOCENTE });
    const alumno = await testApp.seed({ email: 'alumno@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO });
    const alumnoDos = await testApp.seed({ email: 'alumno-dos@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO });
    return {
      admin: await tokenFor('admin@upslp.edu.mx'),
      docente: await tokenFor('docente@upslp.edu.mx'),
      alumno: await tokenFor('alumno@upslp.edu.mx'),
      alumnoDos: await tokenFor('alumno-dos@upslp.edu.mx'),
      docenteId: docente,
      alumnoId: alumno,
      alumnoDosId: alumnoDos,
    };
  };

  const crearPeriodo = async (adminToken: string, name = '2026-A') => {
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

  const consultarHistorial = (token: string, query = '') =>
    http().get(`/student-history${query}`).set('Authorization', `Bearer ${token}`);

  it('un alumno ve sus tutorías con fecha, contacto, tema, resumen y PDF (nulo por ahora)', async () => {
    const { admin, docente, alumno, alumnoId, docenteId } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumnoId, teacherId: docenteId });
    await registrar(docente, tutoriaValida(periodId, alumnoId, { contactNumber: 2, date: '2026-10-05', topic: 'Segundo contacto' }));
    await registrar(docente, tutoriaValida(periodId, alumnoId, { contactNumber: 1, date: '2026-09-10', topic: 'Primer contacto' }));

    const response = await consultarHistorial(alumno, `?periodId=${periodId}`);

    expect(response.status).toBe(200);
    expect(response.body.tutorias).toEqual([
      {
        id: expect.any(String),
        periodId,
        contactNumber: 1,
        date: '2026-09-10',
        topic: 'Primer contacto',
        summary: 'Se revisaron las materias reprobadas y el plan de regularización.',
        pdfUrl: null,
      },
      {
        id: expect.any(String),
        periodId,
        contactNumber: 2,
        date: '2026-10-05',
        topic: 'Segundo contacto',
        summary: 'Se revisaron las materias reprobadas y el plan de regularización.',
        pdfUrl: null,
      },
    ]);
  });

  it('un alumno ve su avance como contactos completados de 3 en el periodo', async () => {
    const { admin, docente, alumno, alumnoId, docenteId } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumnoId, teacherId: docenteId });
    const sinContactos = await consultarHistorial(alumno, `?periodId=${periodId}`);
    await registrar(docente, tutoriaValida(periodId, alumnoId, { contactNumber: 1 }));
    await registrar(docente, tutoriaValida(periodId, alumnoId, { contactNumber: 3 }));
    const conDos = await consultarHistorial(alumno, `?periodId=${periodId}`);

    expect(sinContactos.body.avance).toEqual({ contactosCompletados: 0, contactosTotales: 3 });
    expect(conDos.body.avance).toEqual({ contactosCompletados: 2, contactosTotales: 3 });
  });

  it('sin periodId usa el periodo de la asignación más reciente del alumno', async () => {
    const { admin, docente, alumno, alumnoId, docenteId } = await seedPeople();
    const periodoAnterior = await crearPeriodo(admin, '2026-A');
    await asignar(admin, { periodId: periodoAnterior, studentId: alumnoId, teacherId: docenteId });
    await registrar(docente, tutoriaValida(periodoAnterior, alumnoId, { contactNumber: 1 }));
    await http().post(`/periods/${periodoAnterior}/close`).set('Authorization', `Bearer ${admin}`);
    const activePeriodId = await crearPeriodo(admin, '2027-A');
    await asignar(admin, { periodId: activePeriodId, studentId: alumnoId, teacherId: docenteId });
    await registrar(docente, tutoriaValida(activePeriodId, alumnoId, { contactNumber: 2 }));

    const response = await consultarHistorial(alumno);

    expect(response.status).toBe(200);
    expect(response.body.periodId).toBe(activePeriodId);
    expect(response.body.avance).toEqual({ contactosCompletados: 1, contactosTotales: 3 });
    expect(response.body.tutorias.map((t: { contactNumber: number }) => t.contactNumber)).toEqual([2]);
  });

  it('un alumno sin asignaciones ve historial vacío y avance en cero', async () => {
    const { alumno } = await seedPeople();

    const response = await consultarHistorial(alumno);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      periodId: null,
      avance: { contactosCompletados: 0, contactosTotales: 3 },
      tutorias: [],
    });
  });

  it('un alumno no ve tutorías ni avance de otros alumnos, aunque envíe otro studentId', async () => {
    const { admin, docente, alumno, alumnoId, alumnoDosId, docenteId } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumnoId, teacherId: docenteId });
    await asignar(admin, { periodId, studentId: alumnoDosId, teacherId: docenteId });
    await registrar(docente, tutoriaValida(periodId, alumnoDosId, { contactNumber: 1, topic: 'Tema de otro alumno' }));
    await registrar(docente, tutoriaValida(periodId, alumnoDosId, { contactNumber: 2 }));

    const propio = await consultarHistorial(alumno, `?periodId=${periodId}`);
    const conStudentId = await consultarHistorial(alumno, `?periodId=${periodId}&studentId=${alumnoDosId}`);

    expect(propio.body.tutorias).toEqual([]);
    expect(propio.body.avance.contactosCompletados).toBe(0);
    expect(conStudentId.body.tutorias).toEqual([]);
    expect(conStudentId.body.avance.contactosCompletados).toBe(0);
    expect(JSON.stringify(conStudentId.body)).not.toContain('Tema de otro alumno');
  });

  it('el docente, el admin y las peticiones sin sesión no pueden consultar el historial', async () => {
    const { admin, docente } = await seedPeople();

    const porDocente = await consultarHistorial(docente);
    const porAdmin = await consultarHistorial(admin);
    const sinSesion = await http().get('/student-history');

    expect(porDocente.status).toBe(403);
    expect(porAdmin.status).toBe(403);
    expect(sinSesion.status).toBe(401);
  });

  it('responde 404 con mensaje en español si el periodo no existe', async () => {
    const { alumno } = await seedPeople();

    const response = await consultarHistorial(alumno, '?periodId=00000000-0000-4000-8000-000000000000');

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Periodo no encontrado');
  });

  it('rechaza un periodId que no es un identificador válido', async () => {
    const { alumno } = await seedPeople();

    const response = await consultarHistorial(alumno, '?periodId=no-es-uuid');

    expect(response.status).toBe(400);
    expect(response.body.message).toEqual(expect.arrayContaining([expect.stringMatching(/periodo/i)]));
  });

  it('el historial de un periodo cerrado sigue disponible para el alumno', async () => {
    const { admin, docente, alumno, alumnoId, docenteId } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumnoId, teacherId: docenteId });
    await registrar(docente, tutoriaValida(periodId, alumnoId, { contactNumber: 1 }));
    await http().post(`/periods/${periodId}/close`).set('Authorization', `Bearer ${admin}`);

    const response = await consultarHistorial(alumno, `?periodId=${periodId}`);

    expect(response.status).toBe(200);
    expect(response.body.tutorias).toHaveLength(1);
    expect(response.body.avance.contactosCompletados).toBe(1);
  });
  it('una tutoría con PDF muestra pdfUrl no nulo y el alumno descarga el archivo desde esa ruta', async () => {
    const { admin, docente, alumno, alumnoId, docenteId } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumnoId, teacherId: docenteId });
    const creada = await registrar(docente, tutoriaValida(periodId, alumnoId, { contactNumber: 1 }));
    const contenido = Buffer.from('%PDF-1.4\nformato firmado\n%%EOF\n');
    await http()
      .post(`/tutorias/${creada.body.id}/pdf`)
      .set('Authorization', `Bearer ${docente}`)
      .attach('file', contenido, { filename: 'formato.pdf', contentType: 'application/pdf' });

    const historial = await consultarHistorial(alumno, `?periodId=${periodId}`);
    const pdfUrl = historial.body.tutorias[0].pdfUrl as string | null;
    expect(pdfUrl).toBe(`/tutorias/${creada.body.id}/pdf`);

    const descarga = await http()
      .get(pdfUrl as string)
      .set('Authorization', `Bearer ${alumno}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });
    expect(descarga.status).toBe(200);
    expect(descarga.headers['content-type']).toMatch(/^application\/pdf/);
    expect(Buffer.from(descarga.body as Buffer)).toEqual(contenido);
  });
});
