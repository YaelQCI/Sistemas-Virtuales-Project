import request from 'supertest';
import { DataSource } from 'typeorm';
import { createTestApp, TestApp } from './support/app';

describe('Errores no controlados (e2e, API HTTP + PostgreSQL real)', () => {
  let testApp: TestApp;

  beforeEach(async () => {
    testApp = await createTestApp();
  });

  afterEach(async () => {
    await testApp.close();
  });

  const http = () => request(testApp.app.getHttpServer());

  it('un fallo inesperado responde 500 con un mensaje en español', async () => {
    await testApp.app.get(DataSource).destroy();

    const response = await http()
      .post('/auth/login')
      .send({ email: 'alumno@upslp.edu.mx', password: 'Contrasena-123' });

    expect(response.status).toBe(500);
    expect(response.body.message).toBe('Ocurrió un error en el servidor. Intente de nuevo más tarde');
  });

  it('un cuerpo JSON mal formado sigue siendo un error de la petición', async () => {
    const response = await http().post('/auth/login').set('Content-Type', 'application/json').send('{"email":');

    expect(response.status).toBe(400);
  });
});
