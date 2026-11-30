import { spawn } from 'child_process';
import { join } from 'path';
import request from 'supertest';
import { createTestApp, TestApp, TEST_JWT_SECRET } from './support/app';
import { CleanDatabase, createCleanDatabase } from './support/database';

/** Ejecuta el comando real y le responde las preguntas por la entrada estándar. */
function createAdmin(databaseUrl: string, answers: string[]) {
  return new Promise<{ code: number | null; output: string }>((resolve, reject) => {
    const child = spawn('npm run create:admin', {
      cwd: join(__dirname, '..'),
      shell: true,
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        JWT_SECRET: TEST_JWT_SECRET,
        FILE_STORAGE_PATH: './storage',
      },
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(answers.map((answer) => `${answer}\n`).join(''));
  });
}

describe('npm run create:admin (e2e, comando real + PostgreSQL real)', () => {
  let database: CleanDatabase;
  let testApp: TestApp | undefined;

  beforeEach(async () => {
    database = await createCleanDatabase();
  });

  afterEach(async () => {
    if (testApp) await testApp.close();
    else await database.drop();
    testApp = undefined;
  });

  /** Levanta la aplicación sobre la misma base que usó el comando. */
  const api = async () => {
    testApp ??= await createTestApp(database);
    return request(testApp.app.getHttpServer());
  };

  const login = async (email: string, password: string) =>
    (await api()).post('/auth/login').send({ email, password });

  it('en una base vacía crea un admin que puede iniciar sesión', async () => {
    const result = await createAdmin(database.url, [
      'Primer.Admin@upslp.edu.mx',
      'Primer Admin',
      'Secreta-123',
    ]);

    expect(result.output).toContain('Administrador creado: primer.admin@upslp.edu.mx');
    expect(result.output).not.toContain('Secreta-123');
    expect(result.code).toBe(0);

    const session = await login('primer.admin@upslp.edu.mx', 'Secreta-123');
    expect(session.status).toBe(201);

    const me = await (await api())
      .get('/auth/me')
      .set('Authorization', `Bearer ${session.body.accessToken}`);
    expect(me.body).toMatchObject({ name: 'Primer Admin', role: 'admin' });
  });

  it('con datos inválidos explica en español qué corregir y no crea la cuenta', async () => {
    const result = await createAdmin(database.url, ['no-es-correo', '   ', 'corta']);

    expect(result.output).toContain('El correo no es válido');
    expect(result.output).toContain('El nombre es obligatorio');
    expect(result.output).toContain('La contraseña debe tener al menos 8 caracteres');
    expect(result.code).toBe(1);
    expect((await login('no-es-correo', 'corta')).status).not.toBe(201);
  });

  it('rechaza un correo ya registrado sin cambiar la contraseña anterior', async () => {
    await createAdmin(database.url, ['admin@upslp.edu.mx', 'Admin', 'Secreta-123']);

    const result = await createAdmin(database.url, ['admin@upslp.edu.mx', 'Otro', 'Distinta-123']);

    expect(result.output).toContain('Ya existe una cuenta con ese correo');
    expect(result.code).toBe(1);
    expect((await login('admin@upslp.edu.mx', 'Secreta-123')).status).toBe(201);
    expect((await login('admin@upslp.edu.mx', 'Distinta-123')).status).toBe(401);
  });
});
