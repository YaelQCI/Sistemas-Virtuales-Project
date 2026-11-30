'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Button, ErrorMessage, Loading } from './components/ui';
import { ROLES } from './lib/roles';
import { useCurrentSession } from './lib/useCurrentSession';

/** Entrada: lleva al inicio del rol o al inicio de sesión. */
export default function HomePage() {
  const router = useRouter();
  const { user, error, signedOut, retry } = useCurrentSession();

  useEffect(() => {
    if (user) router.replace(ROLES[user.role].home);
    else if (signedOut) router.replace('/login');
  }, [user, signedOut, router]);

  return (
    <main className="mx-auto max-w-md space-y-3 p-4">
      {error ? (
        <>
          <ErrorMessage>{error}</ErrorMessage>
          <Button onClick={retry}>Reintentar</Button>
        </>
      ) : (
        <Loading />
      )}
    </main>
  );
}
