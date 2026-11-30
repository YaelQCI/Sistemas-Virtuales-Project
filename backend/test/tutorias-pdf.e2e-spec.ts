import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

const PDF_CONTENT = Buffer.from('%PDF-1.4\n% formato de seguimiento de prueba\n%%EOF\n');
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const TUTORIA_INEXISTENTE = '00000000-0000-4000-8000-000000000000';

describe('Adjunto PDF a tutorías (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;
  let storageDir: string;

  beforeEach(async () => {
    testApp = await createTestApp();
    storageDir = testApp.storageDir;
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

  const seedPeople = async () => {
    await testApp.seed({ email: 'admin@upslp.edu.mx', password: PASSWORD, role: UserRole.ADMIN });
    const docenteA = await testApp.seed({ email: 'docente-a@upslp.edu.mx', password: PASSWORD, role: UserRole.DOCENTE });
    await testApp.seed({ email: 'docente-b@upslp.edu.mx', password: PASSWORD, role: UserRole.DOCENTE });
    const alumno = await testApp.seed({ email: 'alumno@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO });
    return { admin: await tokenFor('admin@upslp.edu.mx'), docenteA, alumno };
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

  const tutoriaValida = (periodId: string, studentId: string) => ({
    periodId,
    studentId,
    contactNumber: 1,
    date: '2026-09-10',
    topic: 'Seguimiento de carga académica',
    durationMinutes: 45,
    summary: 'Se revisaron las materias reprobadas.',
  });

  /** Prepara un periodo, un alumno asignado a docenteA y una tutoría registrada por él. */
  const prepararTutoria = async () => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');
    const creada = await registrar(tokenDocente, tutoriaValida(periodId, alumno));
    return { admin, alumno, periodId, tokenDocente, tutoriaId: creada.body.id as string };
  };

  const adjuntar = (
    token: string,
    tutoriaId: string,
    file: Buffer,
    filename = 'formato.pdf',
    contentType = 'application/pdf',
  ) =>
    http()
      .post(`/tutorias/${tutoriaId}/pdf`)
      .set('Authorization', `Bearer ${token}`)
      .attach('file', file, { filename, contentType });

  const referenciaGuardada = async (tutoriaId: string): Promise<string | null> => {
    const rows = await testApp.app
      .get(DataSource)
      .query('SELECT pdf_path FROM tutorias WHERE id = $1', [tutoriaId]);
    return rows[0].pdf_path as string | null;
  };

  it('un docente adjunta un PDF a una tutoría propia; el archivo queda en la ruta configurada y la BD guarda solo la referencia', async () => {
    const { tokenDocente, tutoriaId } = await prepararTutoria();

    const response = await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: tutoriaId, hasPdf: true });

    const referencia = await referenciaGuardada(tutoriaId);
    expect(referencia).toEqual(expect.any(String));
    expect(referencia).not.toContain(storageDir);
    expect(referencia).toMatch(/\.pdf$/);
    const guardado = join(storageDir, referencia as string);
    expect(existsSync(guardado)).toBe(true);
    expect(readFileSync(guardado)).toEqual(PDF_CONTENT);
  });

  it('una tutoría sin PDF sigue siendo válida y no tiene referencia guardada', async () => {
    const { tutoriaId } = await prepararTutoria();

    expect(tutoriaId).toEqual(expect.any(String));
    expect(await referenciaGuardada(tutoriaId)).toBeNull();
  });

  it.each([
    ['un archivo de texto con extensión .pdf', Buffer.from('solo texto'), 'formato.pdf', 'text/plain'],
    ['un archivo con tipo PDF pero contenido que no es PDF', Buffer.from('hola mundo'), 'formato.pdf', 'application/pdf'],
    ['una imagen', Buffer.from([0x89, 0x50, 0x4e, 0x47]), 'foto.png', 'image/png'],
  ])('rechaza %s con un mensaje en español', async (_descripcion, contenido, filename, contentType) => {
    const { tokenDocente, tutoriaId } = await prepararTutoria();

    const response = await adjuntar(tokenDocente, tutoriaId, contenido, filename, contentType);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('El archivo debe ser un PDF');
    expect(await referenciaGuardada(tutoriaId)).toBeNull();
  });

  it('rechaza la petición si no se envía ningún archivo', async () => {
    const { tokenDocente, tutoriaId } = await prepararTutoria();

    const response = await http()
      .post(`/tutorias/${tutoriaId}/pdf`)
      .set('Authorization', `Bearer ${tokenDocente}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Debe adjuntar un archivo PDF');
  });

  it.each([
    ['en un campo con otro nombre', ['documento']],
    ['de dos archivos a la vez', ['file', 'file']],
  ])('rechaza el envío %s con un mensaje en español', async (_descripcion, campos) => {
    const { tokenDocente, tutoriaId } = await prepararTutoria();

    const peticion = http().post(`/tutorias/${tutoriaId}/pdf`).set('Authorization', `Bearer ${tokenDocente}`);
    for (const campo of campos) {
      peticion.attach(campo, PDF_CONTENT, { filename: 'formato.pdf', contentType: 'application/pdf' });
    }
    const response = await peticion;

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Debe adjuntar un archivo PDF');
    expect(await referenciaGuardada(tutoriaId)).toBeNull();
  });

  it('rechaza un PDF mayor a 10 MB con un mensaje en español', async () => {
    const { tokenDocente, tutoriaId } = await prepararTutoria();
    const grande = Buffer.concat([PDF_CONTENT, Buffer.alloc(MAX_PDF_BYTES)]);

    const response = await adjuntar(tokenDocente, tutoriaId, grande);

    expect(response.status).toBe(413);
    expect(response.body.message).toBe('El archivo excede el tamaño máximo de 10 MB');
    expect(await referenciaGuardada(tutoriaId)).toBeNull();
  });

  it('reemplazar el PDF actualiza la referencia y elimina el archivo anterior', async () => {
    const { tokenDocente, tutoriaId } = await prepararTutoria();
    await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);
    const anterior = await referenciaGuardada(tutoriaId);

    const segundo = Buffer.from('%PDF-1.7\nsegunda versión\n%%EOF\n');
    const response = await adjuntar(tokenDocente, tutoriaId, segundo);

    expect(response.status).toBe(201);
    const nueva = await referenciaGuardada(tutoriaId);
    expect(nueva).not.toBe(anterior);
    expect(existsSync(join(storageDir, nueva as string))).toBe(true);
    expect(existsSync(join(storageDir, anterior as string))).toBe(false);
  });

  it('un docente no puede adjuntar PDF a una tutoría de otro docente', async () => {
    const { tutoriaId } = await prepararTutoria();
    const tokenOtro = await tokenFor('docente-b@upslp.edu.mx');

    const response = await adjuntar(tokenOtro, tutoriaId, PDF_CONTENT);

    expect(response.status).toBe(403);
    expect(await referenciaGuardada(tutoriaId)).toBeNull();
  });

  it('responde 404 si la tutoría no existe', async () => {
    const { tokenDocente } = await prepararTutoria();

    const response = await adjuntar(tokenDocente, TUTORIA_INEXISTENTE, PDF_CONTENT);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe('Tutoría no encontrada');
  });

  it('no permite adjuntar PDF cuando el periodo está cerrado', async () => {
    const { admin, tokenDocente, tutoriaId, periodId } = await prepararTutoria();
    await http().post(`/periods/${periodId}/close`).set('Authorization', `Bearer ${admin}`);

    const response = await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe('El periodo está cerrado');
    expect(await referenciaGuardada(tutoriaId)).toBeNull();
  });

  const descargar = (token: string | null, tutoriaId: string) => {
    const peticion = http().get(`/tutorias/${tutoriaId}/pdf`);
    if (token) peticion.set('Authorization', `Bearer ${token}`);
    return peticion.buffer(true).parse((res, callback) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => {
        const contenido = Buffer.concat(chunks);
        // Los errores llegan como JSON; el PDF como binario.
        const esJson = String(res.headers['content-type'] ?? '').includes('application/json');
        callback(null, esJson ? JSON.parse(contenido.toString('utf8')) : contenido);
      });
    });
  };

  describe('descarga del PDF (GET /tutorias/:id/pdf)', () => {
    it('el docente dueño de la tutoría descarga el PDF con Content-Type application/pdf', async () => {
      const { tokenDocente, tutoriaId } = await prepararTutoria();
      await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);

      const response = await descargar(tokenDocente, tutoriaId);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/^application\/pdf/);
      expect(Buffer.from(response.body as Buffer)).toEqual(PDF_CONTENT);
    });

    it('el alumno dueño de la tutoría descarga su propio PDF', async () => {
      const { tokenDocente, tutoriaId } = await prepararTutoria();
      await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);
      const tokenAlumno = await tokenFor('alumno@upslp.edu.mx');

      const response = await descargar(tokenAlumno, tutoriaId);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/^application\/pdf/);
      expect(Buffer.from(response.body as Buffer)).toEqual(PDF_CONTENT);
    });

    it('un docente que no registró la tutoría recibe 403', async () => {
      const { tokenDocente, tutoriaId } = await prepararTutoria();
      await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);
      const tokenOtro = await tokenFor('docente-b@upslp.edu.mx');

      const response = await descargar(tokenOtro, tutoriaId);

      expect(response.status).toBe(403);
    });

    it('un alumno ajeno recibe 403 aunque la tutoría tenga PDF', async () => {
      const { tokenDocente, tutoriaId } = await prepararTutoria();
      await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);
      await testApp.seed({ email: 'alumno-dos@upslp.edu.mx', password: PASSWORD, role: UserRole.ALUMNO });
      const tokenOtroAlumno = await tokenFor('alumno-dos@upslp.edu.mx');

      const response = await descargar(tokenOtroAlumno, tutoriaId);

      expect(response.status).toBe(403);
    });

    it('el admin recibe 403 y una petición sin sesión recibe 401', async () => {
      const { admin, tokenDocente, tutoriaId } = await prepararTutoria();
      await adjuntar(tokenDocente, tutoriaId, PDF_CONTENT);

      expect((await descargar(admin, tutoriaId)).status).toBe(403);
      expect((await descargar(null, tutoriaId)).status).toBe(401);
    });

    it('responde 404 con mensaje en español si la tutoría no existe', async () => {
      const { tokenDocente } = await prepararTutoria();

      const response = await descargar(tokenDocente, TUTORIA_INEXISTENTE);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Tutoría no encontrada');
    });

    it('responde 404 con mensaje en español si la tutoría no tiene PDF', async () => {
      const { tokenDocente, tutoriaId } = await prepararTutoria();

      const response = await descargar(tokenDocente, tutoriaId);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('La tutoría no tiene PDF adjunto');
    });
  });

  it('el admin y el alumno no pueden adjuntar PDF', async () => {
    const { admin, tutoriaId } = await prepararTutoria();
    const tokenAlumno = await tokenFor('alumno@upslp.edu.mx');

    const porAdmin = await adjuntar(admin, tutoriaId, PDF_CONTENT);
    const porAlumno = await adjuntar(tokenAlumno, tutoriaId, PDF_CONTENT);

    expect(porAdmin.status).toBe(403);
    expect(porAlumno.status).toBe(403);
  });
});
