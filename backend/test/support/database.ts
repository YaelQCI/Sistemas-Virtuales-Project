import { Client } from 'pg';
import { randomBytes } from 'crypto';

export interface CleanDatabase {
  url: string;
  drop: () => Promise<void>;
}

/**
 * Crea una base PostgreSQL nueva y vacía para una ejecución de pruebas.
 * DATABASE_URL apunta a un servidor con permisos para crear bases
 * (por ejemplo, la base `postgres` del servidor local).
 */
export async function createCleanDatabase(): Promise<CleanDatabase> {
  const adminUrl = process.env.DATABASE_URL;
  if (!adminUrl) {
    throw new Error(
      'Defina DATABASE_URL apuntando a un servidor PostgreSQL local para ejecutar las pruebas e2e.',
    );
  }

  const name = `tutorias_e2e_${randomBytes(6).toString('hex')}`;
  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
  } finally {
    await admin.end();
  }

  const url = new URL(adminUrl);
  url.pathname = `/${name}`;

  return {
    url: url.toString(),
    drop: async () => {
      const cleanup = new Client({ connectionString: adminUrl });
      await cleanup.connect();
      try {
        await cleanup.query(
          'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
          [name],
        );
        await cleanup.query(`DROP DATABASE IF EXISTS "${name}"`);
      } finally {
        await cleanup.end();
      }
    },
  };
}
