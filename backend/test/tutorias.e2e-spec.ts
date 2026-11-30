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

  it('rechaza una duración mayor a 480 minutos al registrar y al editar, con mensaje en español', async () => {
    const { admin, docenteA, alumno } = await seedPeople();
    const periodId = await crearPeriodo(admin);
    await asignar(admin, { periodId, studentId: alumno, teacherId: docenteA });
    const tokenDocente = await tokenFor('docente-a@upslp.edu.mx');

    const tooLong = await registrar(tokenDocente, tutoriaValida(periodId, alumno, { durationMinutes: 3000000000 }));
    const created = await registrar(tokenDocente, tutoriaValida(periodId, alumno, { durationMinutes: 480 }));
    const edited = await http()
      .patch(`/tutorias/${created.body.id}`)
      .set('Authorization', `Bearer ${tokenDocente}`)
      .send({ durationMinutes: 481 });

    expect(created.status).toBe(201);
    for (const response of [tooLong, edited]) {
      expect(response.status).toBe(400);
      expect(response.body.message).toContain('La duración no puede ser mayor a 480 minutos');
    }
  });

  describe('edición y cierre de tutorías', () => {
    const editar = (token: string, id: string, body: Record<string, unknown>) =>
      http().patch(`/tutorias/${id}`).set('Authorization', `Bearer ${token}`).send(body);

    /** Prepara admin, docente A (dueño), docente B (ajeno) y un alumno asignado a docente A. */
    const escenario = async () => {
      const people = await seedPeople();
      const periodId = await crearPeriodo(people.admin);
      await asignar(people.admin, { periodId, studentId: people.alumno, teacherId: people.docenteA });
      const tokenDocenteA = await tokenFor('docente-a@upslp.edu.mx');
      const creada = await registrar(tokenDocenteA, tutoriaValida(periodId, people.alumno));
      return {
        ...people,
        periodId,
        tokenDocenteA,
        tokenDocenteB: await tokenFor('docente-b@upslp.edu.mx'),
        tokenAlumno: await tokenFor('alumno@upslp.edu.mx'),
        tutoriaId: creada.body.id as string,
      };
    };

    it('un docente edita sus propias tutorías mientras el periodo está abierto', async () => {
      const { tokenDocenteA, tutoriaId, periodId, alumno, docenteA } = await escenario();

      const response = await editar(tokenDocenteA, tutoriaId, {
        topic: 'Seguimiento de regularización',
        durationMinutes: 60,
        summary: 'Se acordó un plan de regularización con fechas.',
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: tutoriaId,
        periodId,
        studentId: alumno,
        teacherId: docenteA,
        contactNumber: 1,
        date: '2026-09-10',
        topic: 'Seguimiento de regularización',
        durationMinutes: 60,
        summary: 'Se acordó un plan de regularización con fechas.',
      });
    });

    it('la edición no cambia el alumno ni el periodo de la tutoría', async () => {
      const { tokenDocenteA, tutoriaId, periodId, alumno, alumnoDos } = await escenario();

      const response = await editar(tokenDocenteA, tutoriaId, { studentId: alumnoDos, periodId: alumnoDos });

      expect(response.status).toBe(200);
      expect(response.body.studentId).toBe(alumno);
      expect(response.body.periodId).toBe(periodId);
    });

    it('rechaza editar una tutoría de un periodo cerrado con mensaje en español', async () => {
      const { admin, tokenDocenteA, tutoriaId, periodId } = await escenario();
      await http().post(`/periods/${periodId}/close`).set('Authorization', `Bearer ${admin}`);

      const response = await editar(tokenDocenteA, tutoriaId, { topic: 'Cambio tardío' });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe('El periodo está cerrado');
    });

    it('un docente no puede editar tutorías de otro docente', async () => {
      const { tokenDocenteB, tutoriaId } = await escenario();

      const response = await editar(tokenDocenteB, tutoriaId, { topic: 'Edición ajena' });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('Solo puede editar sus propias tutorías');
    });

    it('rechaza una edición con número de contacto inválido', async () => {
      const { tokenDocenteA, tutoriaId } = await escenario();

      const response = await editar(tokenDocenteA, tutoriaId, { contactNumber: 5 });

      expect(response.status).toBe(400);
      expect(response.body.message).toEqual(
        expect.arrayContaining([expect.stringMatching(/contacto/i)]),
      );
    });

    it('no permite cambiar el contacto a uno ya registrado para el mismo alumno y periodo', async () => {
      const { tokenDocenteA, tutoriaId, periodId, alumno } = await escenario();
      await registrar(tokenDocenteA, tutoriaValida(periodId, alumno, { contactNumber: 2 }));

      const response = await editar(tokenDocenteA, tutoriaId, { contactNumber: 2 });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe('Ya existe una tutoría con ese contacto para el alumno en este periodo');
    });

    it('responde 404 cuando la tutoría no existe', async () => {
      const { tokenDocenteA } = await escenario();

      const response = await editar(tokenDocenteA, '00000000-0000-4000-8000-000000000000', { topic: 'Nada' });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Tutoría no encontrada');
    });

    it('el admin y el alumno no pueden editar tutorías', async () => {
      const { admin, tokenAlumno, tutoriaId } = await escenario();

      const porAdmin = await editar(admin, tutoriaId, { topic: 'Admin' });
      const porAlumno = await editar(tokenAlumno, tutoriaId, { topic: 'Alumno' });

      expect(porAdmin.status).toBe(403);
      expect(porAlumno.status).toBe(403);
    });

    it('no existe ninguna ruta para borrar tutorías', async () => {
      const { tokenDocenteA, tutoriaId } = await escenario();

      const borrado = await http()
        .delete(`/tutorias/${tutoriaId}`)
        .set('Authorization', `Bearer ${tokenDocenteA}`);
      const sigueExistiendo = await editar(tokenDocenteA, tutoriaId, { topic: 'Sigue existiendo' });

      expect(borrado.status).toBe(404);
      expect(sigueExistiendo.status).toBe(200);
    });
  });
});
