import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

const PASSWORD = 'Contrasena-123';
const PDF_CONTENT = Buffer.from('%PDF-1.4\n% formato de seguimiento de prueba\n%%EOF\n');

describe('Tutorías del docente: consulta y reglas de acceso (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.close();
  });

  const http = () => request(testApp.app.getHttpServer());
  const bearer = (token: string): [string, string] => ['Authorization', `Bearer ${token}`];

  const seedUser = async (email: string, role: UserRole, name: string) => {
    const id = await testApp.seed({ email, password: PASSWORD, role, name });
    const response = await http().post('/auth/login').send({ email, password: PASSWORD });
    return { id, token: response.body.accessToken as string };
  };

  /**
   * Periodo abierto con Ana y Beto asignados al docente A y Carla al docente B.
   * El docente A ya registró una tutoría de Ana.
   */
  const scenario = async () => {
    const admin = await seedUser('admin@upslp.edu.mx', UserRole.ADMIN, 'Admin');
    const teacherA = await seedUser('docente-a@upslp.edu.mx', UserRole.DOCENTE, 'Docente A');
    const teacherB = await seedUser('docente-b@upslp.edu.mx', UserRole.DOCENTE, 'Docente B');
    const ana = await seedUser('ana@upslp.edu.mx', UserRole.ALUMNO, 'Ana');
    const beto = await seedUser('beto@upslp.edu.mx', UserRole.ALUMNO, 'Beto');
    const carla = await seedUser('carla@upslp.edu.mx', UserRole.ALUMNO, 'Carla');

    const period = await http()
      .post('/periods')
      .set(...bearer(admin.token))
      .send({ name: '2026-A', startDate: '2026-08-01', endDate: '2026-12-15' });
    const periodId = period.body.id as string;

    const assign = async (studentId: string, teacherId: string) => {
      const response = await http()
        .post('/assignments')
        .set(...bearer(admin.token))
        .send({ periodId, studentId, teacherId });
      return response.body.id as string;
    };
    await assign(beto.id, teacherA.id);
    const anaAssignmentId = await assign(ana.id, teacherA.id);
    await assign(carla.id, teacherB.id);

    const tutoria = await register(teacherA.token, periodId, ana.id, 1);

    return {
      admin,
      teacherA,
      teacherB,
      ana,
      beto,
      carla,
      periodId,
      tutoriaId: tutoria.body.id as string,
      reassignAna: () =>
        http()
          .patch(`/assignments/${anaAssignmentId}`)
          .set(...bearer(admin.token))
          .send({ teacherId: teacherB.id }),
      closePeriod: () => http().post(`/periods/${periodId}/close`).set(...bearer(admin.token)),
    };
  };

  const register = (token: string, periodId: string, studentId: string, contactNumber: number) =>
    http()
      .post('/tutorias')
      .set(...bearer(token))
      .send({
        periodId,
        studentId,
        contactNumber,
        date: '2026-09-10',
        topic: 'Carga académica',
        durationMinutes: 45,
        summary: 'Se revisaron las materias.',
      });

  const listStudents = (token: string, periodId: string) =>
    http().get('/tutorias/students').query({ periodId }).set(...bearer(token));

  describe('alumnos del docente (GET /tutorias/students)', () => {
    it('devuelve solo sus alumnos asignados en el periodo, con nombre y en orden alfabético', async () => {
      const { teacherA, ana, beto, periodId } = await scenario();

      const response = await listStudents(teacherA.token, periodId);

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { studentId: ana.id, name: 'Ana' },
        { studentId: beto.id, name: 'Beto' },
      ]);
    });

    it('rechaza un periodo inexistente y a quien no es docente', async () => {
      const { teacherA, admin, ana, periodId } = await scenario();

      const missing = await listStudents(teacherA.token, '00000000-0000-4000-8000-000000000000');

      expect(missing.status).toBe(404);
      expect(missing.body.message).toBe('Periodo no encontrado');
      expect((await listStudents(admin.token, periodId)).status).toBe(403);
      expect((await listStudents(ana.token, periodId)).status).toBe(403);
    });
  });

  const listTutorias = (token: string, periodId: string, studentId: string) =>
    http().get('/tutorias').query({ periodId, studentId }).set(...bearer(token));

  const attachPdf = (token: string, tutoriaId: string) =>
    http()
      .post(`/tutorias/${tutoriaId}/pdf`)
      .set(...bearer(token))
      .attach('file', PDF_CONTENT, { filename: 'formato.pdf', contentType: 'application/pdf' });

  describe('tutorías de un alumno (GET /tutorias)', () => {
    it('el docente asignado las ve ordenadas por contacto, con quién las registró y si puede editarlas', async () => {
      const { teacherA, ana, periodId, tutoriaId } = await scenario();
      await register(teacherA.token, periodId, ana.id, 3);
      await register(teacherA.token, periodId, ana.id, 2);
      await attachPdf(teacherA.token, tutoriaId);

      const response = await listTutorias(teacherA.token, periodId, ana.id);

      expect(response.status).toBe(200);
      expect(response.body.map((t: { contactNumber: number }) => t.contactNumber)).toEqual([1, 2, 3]);
      expect(response.body[0]).toEqual({
        id: tutoriaId,
        periodId,
        studentId: ana.id,
        teacherId: teacherA.id,
        teacherName: 'Docente A',
        contactNumber: 1,
        date: '2026-09-10',
        topic: 'Carga académica',
        durationMinutes: 45,
        summary: 'Se revisaron las materias.',
        hasPdf: true,
        canEdit: true,
      });
      expect(response.body[1].hasPdf).toBe(false);
    });

    it('en un periodo cerrado las tutorías son de solo lectura', async () => {
      const { teacherA, ana, periodId, closePeriod } = await scenario();
      await closePeriod();

      const response = await listTutorias(teacherA.token, periodId, ana.id);

      expect(response.status).toBe(200);
      expect(response.body.map((t: { canEdit: boolean }) => t.canEdit)).toEqual([false]);
    });

    it('tras una reasignación el nuevo docente ve las anteriores en solo lectura y el anterior ya no', async () => {
      const { teacherA, teacherB, ana, periodId, reassignAna } = await scenario();
      await reassignAna();

      const next = await listTutorias(teacherB.token, periodId, ana.id);
      const previous = await listTutorias(teacherA.token, periodId, ana.id);

      expect(next.status).toBe(200);
      expect(next.body).toEqual([expect.objectContaining({ teacherName: 'Docente A', canEdit: false })]);
      expect(previous.status).toBe(403);
      expect(previous.body.message).toBe('El alumno no está asignado a este docente en el periodo');
    });

    it('rechaza alumnos ajenos, identificadores no válidos y a quien no es docente', async () => {
      const { teacherA, admin, ana, carla, periodId } = await scenario();

      expect((await listTutorias(teacherA.token, periodId, carla.id)).status).toBe(403);
      const invalid = await listTutorias(teacherA.token, periodId, 'ana');
      expect(invalid.status).toBe(400);
      expect(invalid.body.message).toEqual(['El alumno no es válido']);
      expect((await listTutorias(admin.token, periodId, ana.id)).status).toBe(403);
      expect((await listTutorias(ana.token, periodId, ana.id)).status).toBe(403);
    });
  });

  describe('reglas de edición y PDF tras una reasignación', () => {
    const edit = (token: string, tutoriaId: string) =>
      http()
        .patch(`/tutorias/${tutoriaId}`)
        .set(...bearer(token))
        .send({ topic: 'Cambio' });

    const download = (token: string, tutoriaId: string) =>
      http()
        .get(`/tutorias/${tutoriaId}/pdf`)
        .set(...bearer(token));

    const reassigned = async () => {
      const context = await scenario();
      await attachPdf(context.teacherA.token, context.tutoriaId);
      await context.reassignAna();
      return context;
    };

    it('el nuevo docente descarga el PDF de una tutoría anterior, pero no puede editarla ni cambiarlo', async () => {
      const { teacherB, tutoriaId } = await reassigned();

      const downloaded = await download(teacherB.token, tutoriaId);
      const edited = await edit(teacherB.token, tutoriaId);
      const attached = await attachPdf(teacherB.token, tutoriaId);

      expect(downloaded.status).toBe(200);
      expect(Buffer.from(downloaded.body as Buffer)).toEqual(PDF_CONTENT);
      expect(edited.status).toBe(403);
      expect(edited.body.message).toBe('Solo puede editar sus propias tutorías');
      expect(attached.status).toBe(403);
      expect(attached.body.message).toBe('Solo puede adjuntar PDF a sus propias tutorías');
    });

    it('el docente anterior no puede editar, cambiar ni descargar las tutorías que registró', async () => {
      const { teacherA, tutoriaId } = await reassigned();

      const downloaded = await download(teacherA.token, tutoriaId);
      const edited = await edit(teacherA.token, tutoriaId);
      const attached = await attachPdf(teacherA.token, tutoriaId);

      expect(downloaded.status).toBe(403);
      expect(downloaded.body.message).toBe('No tiene permiso para consultar el PDF de esta tutoría');
      expect(edited.status).toBe(403);
      expect(edited.body.message).toBe('El alumno no está asignado a este docente en el periodo');
      expect(attached.status).toBe(403);
      expect(attached.body.message).toBe('El alumno no está asignado a este docente en el periodo');
    });

    it('el alumno conserva el acceso a su PDF después de la reasignación', async () => {
      const { ana, tutoriaId } = await reassigned();

      expect((await download(ana.token, tutoriaId)).status).toBe(200);
    });
  });
});
