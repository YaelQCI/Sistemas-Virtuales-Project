import { readdirSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { UserRole } from '../src/users/user-role.enum';
import { createTestApp, TestApp } from './support/app';

const PDF_CONTENT = Buffer.from('%PDF-1.4\n% prueba de concurrencia\n%%EOF\n');
const PASSWORD = 'Contrasena-123';

/**
 * Para reproducir una carrera sin depender del azar, la prueba retiene una transacción
 * propia sobre las filas afectadas mientras la API atiende la petición.
 */
describe('Escrituras simultáneas sobre tutorías (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.close();
  });

  const http = () => request(testApp.app.getHttpServer());

  const tokenFor = async (email: string) => {
    const response = await http().post('/auth/login').send({ email, password: PASSWORD });
    return response.body.accessToken as string;
  };

  const prepare = async () => {
    const seed = (email: string, role: UserRole) => testApp.seed({ email, password: PASSWORD, role });
    await seed('admin@upslp.edu.mx', UserRole.ADMIN);
    const teacherId = await seed('docente-a@upslp.edu.mx', UserRole.DOCENTE);
    const otherTeacherId = await seed('docente-b@upslp.edu.mx', UserRole.DOCENTE);
    const studentId = await seed('alumno@upslp.edu.mx', UserRole.ALUMNO);
    const admin = await tokenFor('admin@upslp.edu.mx');
    const period = await http()
      .post('/periods')
      .set('Authorization', `Bearer ${admin}`)
      .send({ name: '2026-A', startDate: '2026-08-01', endDate: '2026-12-15' });
    const periodId = period.body.id as string;
    await http()
      .post('/assignments')
      .set('Authorization', `Bearer ${admin}`)
      .send({ periodId, studentId, teacherId });
    const teacher = await tokenFor('docente-a@upslp.edu.mx');
    const tutoria = {
      periodId,
      studentId,
      contactNumber: 1,
      date: '2026-09-10',
      topic: 'Tema original',
      durationMinutes: 45,
      summary: 'Resumen original',
    };
    const register = (contactNumber = 1) =>
      http()
        .post('/tutorias')
        .set('Authorization', `Bearer ${teacher}`)
        .send({ ...tutoria, contactNumber });
    const edit = (id: string) =>
      http().patch(`/tutorias/${id}`).set('Authorization', `Bearer ${teacher}`).send({ topic: 'Tema editado' });
    const attach = (id: string) =>
      http()
        .post(`/tutorias/${id}/pdf`)
        .set('Authorization', `Bearer ${teacher}`)
        .attach('file', PDF_CONTENT, { filename: 'formato.pdf', contentType: 'application/pdf' });

    return { periodId, studentId, otherTeacherId, register, edit, attach };
  };

  /** Peticiones de la base de la prueba que están esperando un bloqueo. */
  const lockWaiters = async (): Promise<number> => {
    const rows = await testApp.app.get(DataSource).query(
      `SELECT count(*)::int AS total FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'`,
    );
    return rows[0].total as number;
  };

  /**
   * Ejecuta `sql` sin confirmar, lanza las peticiones y confirma cuando cada una ya
   * respondió o está detenida esperando a esa transacción.
   */
  async function whileUncommitted(sql: string, params: unknown[], requests: request.Test[]) {
    const runner = testApp.app.get(DataSource).createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.query(sql, params);
      let settled = 0;
      const responses = requests.map((pending) => pending.then((response) => (settled++, response)));
      const deadline = Date.now() + 10_000;
      while (settled + (await lockWaiters()) < requests.length) {
        if (Date.now() > deadline) throw new Error('Las peticiones no llegaron a la base de datos');
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      await runner.commitTransaction();
      return await Promise.all(responses);
    } finally {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      await runner.release();
    }
  }

  const writes = ['registrar', 'editar', 'adjuntar PDF'] as const;

  const startWrite = async (write: (typeof writes)[number]) => {
    const context = await prepare();
    const created = await context.register();
    const id = created.body.id as string;
    const pending = {
      registrar: () => context.register(2),
      editar: () => context.edit(id),
      'adjuntar PDF': () => context.attach(id),
    }[write]();
    return { ...context, pending };
  };

  it.each(writes)('una reasignación simultánea impide %s al docente anterior', async (write) => {
    const { periodId, studentId, otherTeacherId, pending } = await startWrite(write);

    const [response] = await whileUncommitted(
      'UPDATE assignments SET teacher_id = $1 WHERE period_id = $2 AND student_id = $3',
      [otherTeacherId, periodId, studentId],
      [pending],
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe('El alumno no está asignado a este docente en el periodo');
  });

  it.each(writes)('un cierre simultáneo del periodo impide %s', async (write) => {
    const { periodId, pending } = await startWrite(write);

    const [response] = await whileUncommitted(
      "UPDATE periods SET status = 'cerrado' WHERE id = $1",
      [periodId],
      [pending],
    );

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('El periodo está cerrado');
  });

  it('dos reemplazos simultáneos del PDF dejan un solo archivo guardado', async () => {
    const { register, attach } = await prepare();
    const id = (await register()).body.id as string;
    await attach(id);

    const responses = await whileUncommitted('SELECT 1 FROM tutorias WHERE id = $1 FOR UPDATE', [id], [
      attach(id),
      attach(id),
    ]);

    expect(responses.map((response) => response.status)).toEqual([201, 201]);
    expect(readdirSync(join(testApp.storageDir, 'tutorias', id))).toHaveLength(1);
  });

  it('adjuntar un PDF no deshace una edición que aún se está guardando', async () => {
    const { periodId, studentId, register, attach } = await prepare();
    const id = (await register()).body.id as string;

    await whileUncommitted("UPDATE tutorias SET topic = 'Tema editado' WHERE id = $1", [id], [attach(id)]);

    const rows = await testApp.app
      .get(DataSource)
      .query('SELECT topic FROM tutorias WHERE period_id = $1 AND student_id = $2', [periodId, studentId]);
    expect(rows).toEqual([{ topic: 'Tema editado' }]);
  });
});
