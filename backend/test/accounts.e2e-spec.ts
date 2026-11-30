import request from 'supertest';
import { createTestApp, TestApp } from './support/app';
import { UserRole } from '../src/users/user-role.enum';

describe('Gestión de cuentas por admin (e2e, API HTTP + PostgreSQL real)', () => {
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

  const tokenFor = async (email: string, password: string) => {
    const { body } = await login(email, password);
    return body.accessToken as string;
  };

  const createAccount = (token: string, body: Record<string, unknown>) =>
    http().post('/accounts').set('Authorization', `Bearer ${token}`).send(body);

  const listAccounts = (token: string) =>
    http().get('/accounts').set('Authorization', `Bearer ${token}`);

  const deactivate = (token: string, id: string) =>
    http().patch(`/accounts/${id}/deactivate`).set('Authorization', `Bearer ${token}`);

  /** Siembra un admin, un docente y un alumno, y devuelve sus tokens de acceso. */
  const seedSessions = async () => {
    await testApp.seed({ email: 'admin@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.ADMIN });
    await testApp.seed({ email: 'docente@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.DOCENTE });
    await testApp.seed({ email: 'alumno@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.ALUMNO });
    return {
      admin: await tokenFor('admin@upslp.edu.mx', 'Contrasena-123'),
      docente: await tokenFor('docente@upslp.edu.mx', 'Contrasena-123'),
      alumno: await tokenFor('alumno@upslp.edu.mx', 'Contrasena-123'),
    };
  };

  describe('alta de cuentas', () => {
    it('un admin crea cuentas de cualquier rol con contraseña inicial, y cada una puede iniciar sesión con ella', async () => {
      const { admin } = await seedSessions();
      const nuevas = [
        { email: 'nuevo.alumno@upslp.edu.mx', name: 'Alumno Nuevo', role: 'alumno' },
        { email: 'nuevo.docente@upslp.edu.mx', name: 'Docente Nuevo', role: 'docente' },
        { email: 'nuevo.admin@upslp.edu.mx', name: 'Admin Nuevo', role: 'admin' },
      ];

      for (const cuenta of nuevas) {
        const response = await createAccount(admin, { ...cuenta, password: 'Inicial-123' });

        expect(response.status).toBe(201);
        expect(response.body).toEqual({
          id: expect.any(String),
          email: cuenta.email,
          name: cuenta.name,
          role: cuenta.role,
          active: true,
        });
        expect(response.body.passwordHash).toBeUndefined();

        const session = await login(cuenta.email, 'Inicial-123');
        expect(session.status).toBe(201);
      }
    });

    it('rechaza un correo ya registrado, sin importar mayúsculas, con un mensaje en español', async () => {
      const { admin } = await seedSessions();

      const response = await createAccount(admin, {
        email: 'DOCENTE@upslp.edu.mx',
        name: 'Duplicado',
        role: 'docente',
        password: 'Inicial-123',
      });

      expect(response.status).toBe(409);
      expect(response.body.message).toBe('Ya existe una cuenta con ese correo');
    });

    it('responde 400 con mensajes en español cuando los datos son inválidos', async () => {
      const { admin } = await seedSessions();

      const response = await createAccount(admin, {
        email: 'no-es-correo',
        name: 'Sin rol',
        role: 'directivo',
        password: 'corta',
      });

      expect(response.status).toBe(400);
      expect(response.body.message).toEqual(
        expect.arrayContaining([
          'El correo no es válido',
          'El rol no es válido',
          'La contraseña debe tener al menos 8 caracteres',
        ]),
      );
    });
  });

  describe('lista de cuentas', () => {
    it('un admin ve todas las cuentas ordenadas por nombre, con rol y estado y sin datos de contraseña', async () => {
      const seed = (email: string, name: string, role: UserRole, active = true) =>
        testApp.seed({ email, password: 'Contrasena-123', name, role, active });
      const adminId = await seed('admin@upslp.edu.mx', 'Carla Admin', UserRole.ADMIN);
      const alumnoId = await seed('alumno@upslp.edu.mx', 'Ana Alumna', UserRole.ALUMNO);
      const docenteId = await seed('docente@upslp.edu.mx', 'Beto Docente', UserRole.DOCENTE, false);

      const response = await listAccounts(await tokenFor('admin@upslp.edu.mx', 'Contrasena-123'));

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { id: alumnoId, email: 'alumno@upslp.edu.mx', name: 'Ana Alumna', role: 'alumno', active: true },
        { id: docenteId, email: 'docente@upslp.edu.mx', name: 'Beto Docente', role: 'docente', active: false },
        { id: adminId, email: 'admin@upslp.edu.mx', name: 'Carla Admin', role: 'admin', active: true },
      ]);
    });

    it('solo el admin puede listar las cuentas', async () => {
      const { docente, alumno } = await seedSessions();

      for (const token of [docente, alumno]) {
        const response = await listAccounts(token);
        expect(response.status).toBe(403);
        expect(response.body.message).toBe('No tiene permiso para realizar esta acción');
      }

      const anonymous = await http().get('/accounts');
      expect(anonymous.status).toBe(401);
      expect(anonymous.body.message).toBe('Se requiere iniciar sesión para continuar');
    });
  });

  describe('desactivación de cuentas', () => {
    it('un admin desactiva una cuenta y esa cuenta ya no puede iniciar sesión', async () => {
      const { admin } = await seedSessions();
      const created = await createAccount(admin, {
        email: 'baja@upslp.edu.mx',
        name: 'Por dar de baja',
        role: 'alumno',
        password: 'Inicial-123',
      });

      const response = await deactivate(admin, created.body.id);

      expect(response.status).toBe(200);
      expect(response.body.active).toBe(false);

      const session = await login('baja@upslp.edu.mx', 'Inicial-123');
      expect(session.status).toBe(401);
      expect(session.body.message).toBe('Correo o contraseña incorrectos');
    });

    it('desactivar una cuenta conserva el registro de la cuenta', async () => {
      const { admin } = await seedSessions();
      const created = await createAccount(admin, {
        email: 'historial@upslp.edu.mx',
        name: 'Con historial',
        role: 'docente',
        password: 'Inicial-123',
      });

      await deactivate(admin, created.body.id);

      const again = await deactivate(admin, created.body.id);
      expect(again.status).toBe(200);
      expect(again.body).toEqual({
        id: created.body.id,
        email: 'historial@upslp.edu.mx',
        name: 'Con historial',
        role: 'docente',
        active: false,
      });
    });

    it('un admin no puede desactivar su propia cuenta y sigue pudiendo iniciar sesión', async () => {
      const id = await testApp.seed({ email: 'yo@upslp.edu.mx', password: 'Contrasena-123', role: UserRole.ADMIN });
      const admin = await tokenFor('yo@upslp.edu.mx', 'Contrasena-123');

      // El mismo identificador en mayúsculas sigue siendo la propia cuenta.
      for (const own of [id, id.toUpperCase()]) {
        const response = await deactivate(admin, own);
        expect(response.status).toBe(409);
        expect(response.body.message).toBe('No puede desactivar su propia cuenta');
      }

      expect((await login('yo@upslp.edu.mx', 'Contrasena-123')).status).toBe(201);
    });

    it('desactivar una cuenta que no existe responde 404 con mensaje en español', async () => {
      const { admin } = await seedSessions();

      const response = await deactivate(admin, '00000000-0000-4000-8000-000000000000');

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('La cuenta no existe');
    });

    it('un identificador con formato inválido responde 400 con mensaje en español', async () => {
      const { admin } = await seedSessions();

      const response = await deactivate(admin, 'no-es-uuid');

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('El identificador de la cuenta no es válido');
    });
  });

  describe('permisos por rol', () => {
    it('una petición sin token no puede crear ni desactivar cuentas', async () => {
      const { admin } = await seedSessions();
      const created = await createAccount(admin, {
        email: 'protegida@upslp.edu.mx',
        name: 'Protegida',
        role: 'alumno',
        password: 'Inicial-123',
      });

      const create = await http().post('/accounts').send({
        email: 'anonimo@upslp.edu.mx',
        name: 'Anónimo',
        role: 'alumno',
        password: 'Inicial-123',
      });
      const disable = await http().patch(`/accounts/${created.body.id}/deactivate`);

      expect(create.status).toBe(401);
      expect(disable.status).toBe(401);
      expect(create.body.message).toBe('Se requiere iniciar sesión para continuar');
    });

    it('un docente no puede crear cuentas y la cuenta no se crea', async () => {
      const { docente } = await seedSessions();

      const response = await createAccount(docente, {
        email: 'intruso@upslp.edu.mx',
        name: 'Intruso',
        role: 'admin',
        password: 'Inicial-123',
      });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('No tiene permiso para realizar esta acción');
      expect((await login('intruso@upslp.edu.mx', 'Inicial-123')).status).toBe(401);
    });

    it('un alumno no puede crear cuentas', async () => {
      const { alumno } = await seedSessions();

      const response = await createAccount(alumno, {
        email: 'otro@upslp.edu.mx',
        name: 'Otro',
        role: 'alumno',
        password: 'Inicial-123',
      });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('No tiene permiso para realizar esta acción');
    });

    it('un docente no puede desactivar cuentas y la cuenta sigue activa', async () => {
      const { admin, docente } = await seedSessions();
      const created = await createAccount(admin, {
        email: 'sigue-activa@upslp.edu.mx',
        name: 'Sigue activa',
        role: 'alumno',
        password: 'Inicial-123',
      });

      const response = await deactivate(docente, created.body.id);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('No tiene permiso para realizar esta acción');
      expect((await login('sigue-activa@upslp.edu.mx', 'Inicial-123')).status).toBe(201);
    });

    it('un alumno no puede desactivar cuentas', async () => {
      const { admin, alumno } = await seedSessions();
      const created = await createAccount(admin, {
        email: 'otra-cuenta@upslp.edu.mx',
        name: 'Otra cuenta',
        role: 'docente',
        password: 'Inicial-123',
      });

      const response = await deactivate(alumno, created.body.id);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('No tiene permiso para realizar esta acción');
    });
  });
});
