'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Brand } from './components/Brand';
import { Button, ErrorMessage, Loading } from './components/ui';
import { ROLES } from './lib/roles';
import { useCurrentSession } from './lib/useCurrentSession';

/** Entrada: sin sesión presenta la aplicación; con sesión lleva al inicio del rol. */
export default function HomePage() {
  const router = useRouter();
  const { user, error, signedOut, retry } = useCurrentSession();

  useEffect(() => {
    if (user) router.replace(ROLES[user.role].home);
  }, [user, router]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-4">
      <Brand />
      {error ? (
        <div className="space-y-3">
          <ErrorMessage>{error}</ErrorMessage>
          <Button onClick={retry}>Reintentar</Button>
        </div>
      ) : signedOut ? (
        <Link
          href="/login"
          className="rounded-md bg-blueA px-4 py-3 text-center text-sm font-medium text-white hover:bg-blueupslp"
        >
          Iniciar sesión
        </Link>
      ) : (
        <Loading />
      )}
    </main>
  );
}
