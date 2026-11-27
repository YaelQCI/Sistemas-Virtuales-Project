import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Perfil de alumno (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.close();
  });

  const http = () => request(testApp.app.getHttpServer());

  const login = (email: string, password: string) =>
    http().post('/auth/login').send({ email, password });

  const tokenFor = async (email: string) => {
    const { body } = await login(email, 'Contrasena-123');
    return body.accessToken as string;
  };

  const getProfile = (token: string) =>
    http().get('/student-profile').set('Authorization', `Bearer ${token}`);

  const putProfile = (token: string, body: Record<string, unknown>) =>
    http().put('/student-profile').set('Authorization', `Bearer ${token}`).send(body);

  const perfilValido = {
    matricula: 'A01234567',
    carrera: 'Ingeniería en Software',
    semestre: 3,
  };

  /** Siembra un admin, un docente y dos alumnos, y devuelve sus tokens de acceso. */
  const seedSessions = async () => {
    await testApp.seed({ email: 'admin@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.ADMIN });
    await testApp.seed({ email: 'docente@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.DOCENTE });
    await testApp.seed({ email: 'alumno@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.ALUMNO });
    await testApp.seed({ email: 'otro.alumno@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.ALUMNO });
    return {
      admin: await tokenFor('admin@upslp.edu.mx'),
      docente: await tokenFor('docente@upslp.edu.mx'),
      alumno: await tokenFor('alumno@upslp.edu.mx'),
      otroAlumno: await tokenFor('otro.alumno@upslp.edu.mx'),
    };
  };

  describe('registro y edición del propio perfil', () => {
    it('un alumno registra matrícula, carrera y semestre, y los consulta después', async () => {
      const { alumno } = await seedSessions();

      const put = await putProfile(alumno, perfilValido);

      expect(put.status).toBe(200);
      expect(put.body).toEqual(perfilValido);

      const get = await getProfile(alumno);
      expect(get.status).toBe(200);
      expect(get.body).toEqual(perfilValido);
    });

    it('un alumno sin perfil registrado recibe los campos vacíos', async () => {
      const { alumno } = await seedSessions();

      const response = await getProfile(alumno);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ matricula: null, carrera: null, semestre: null });
    });

    it('un alumno edita sus datos y la consulta refleja solo la última versión', async () => {
      const { alumno } = await seedSessions();
      await putProfile(alumno, perfilValido);

      const edicion = { matricula: 'A01234567', carrera: 'Mecatrónica', semestre: 5 };
      const put = await putProfile(alumno, edicion);

      expect(put.status).toBe(200);
      expect(put.body).toEqual(edicion);
      expect((await getProfile(alumno)).body).toEqual(edicion);
    });
  });

  describe('aislamiento entre alumnos', () => {
    it('un alumno no puede modificar el perfil de otro alumno, aunque envíe otro identificador en el cuerpo', async () => {
      const { alumno, otroAlumno } = await seedSessions();
      await putProfile(otroAlumno, { matricula: 'B99999999', carrera: 'Química', semestre: 2 });
      const otroId = (await http().get('/auth/me').set('Authorization', `Bearer ${otroAlumno}`)).body.id;

      const response = await putProfile(alumno, { ...perfilValido, userId: otroId });
      expect(response.status).toBe(200);

      expect((await getProfile(otroAlumno)).body).toEqual({
        matricula: 'B99999999',
        carrera: 'Química',
        semestre: 2,
      });
      expect((await getProfile(alumno)).body).toEqual(perfilValido);
    });

    it('cada alumno solo ve su propio perfil', async () => {
      const { alumno, otroAlumno } = await seedSessions();
      await putProfile(alumno, perfilValido);

      const response = await getProfile(otroAlumno);

      expect(response.body).toEqual({ matricula: null, carrera: null, semestre: null });
    });
  });

  describe('validación de datos', () => {
    it('rechaza datos inválidos con mensajes en español y no guarda nada', async () => {
      const { alumno } = await seedSessions();

      const response = await putProfile(alumno, { matricula: '', carrera: '', semestre: 13 });

      expect(response.status).toBe(400);
      expect(response.body.message).toEqual(
        expect.arrayContaining([
          'La matrícula es obligatoria',
          'La carrera es obligatoria',
          'El semestre debe estar entre 1 y 12',
        ]),
      );
      expect((await getProfile(alumno)).body).toEqual({
        matricula: null,
        carrera: null,
        semestre: null,
      });
    });

    it('rechaza un semestre que no es entero', async () => {
      const { alumno } = await seedSessions();

      const response = await putProfile(alumno, { ...perfilValido, semestre: 2.5 });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('El semestre debe ser un número entero');
    });
  });

  describe('permisos por rol', () => {
    it('una petición sin token no puede consultar ni registrar perfil', async () => {
      await seedSessions();

      const get = await http().get('/student-profile');
      const put = await http().put('/student-profile').send(perfilValido);

      expect(get.status).toBe(401);
      expect(put.status).toBe(401);
      expect(put.body.message).toBe('Se requiere iniciar sesión para continuar');
    });

    it('un docente no puede consultar ni registrar perfiles de alumno', async () => {
      const { docente } = await seedSessions();

      const get = await getProfile(docente);
      const put = await putProfile(docente, perfilValido);

      expect(get.status).toBe(403);
      expect(put.status).toBe(403);
      expect(put.body.message).toBe('No tiene permiso para realizar esta acción');
    });

    it('un admin no puede registrar perfiles de alumno', async () => {
      const { admin } = await seedSessions();

      const response = await putProfile(admin, perfilValido);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('No tiene permiso para realizar esta acción');
    });
  });
});
