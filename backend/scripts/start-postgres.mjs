// Levanta un PostgreSQL local (sin instalación de sistema) usando embedded-postgres.
// Datos en ./.pgdata. Usuario: postgres, contraseña: postgres, puerto: 54329.
import { existsSync } from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';

const dataDir = '.pgdata';
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'postgres',
  port: Number(process.env.PG_PORT ?? 54329),
  persistent: true,
});

if (!existsSync(`${dataDir}/PG_VERSION`)) {
  await pg.initialise();
}
await pg.start();
console.log('PostgreSQL local listo en postgres://postgres:postgres@localhost:54329/postgres');

const shutdown = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
