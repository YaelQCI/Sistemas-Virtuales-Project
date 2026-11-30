'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { Button, Card, ErrorMessage, Input, Loading, PageTitle } from '../components/ui';
import { login } from '../lib/api';
import { ROLES } from '../lib/roles';
import { useCurrentSession } from '../lib/useCurrentSession';

export default function LoginPage() {
  const router = useRouter();
  const session = useCurrentSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Con sesión iniciada (recién o de antes) se va directo al inicio del rol.
  useEffect(() => {
    if (session.user) router.replace(ROLES[session.user.role].home);
  }, [session.user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSending(true);
    const result = await login(email, password);
    setSending(false);
    if (result.ok) {
      session.retry();
    } else {
      setError(result.message);
    }
  }

  // Mientras se comprueba si ya hay sesión no se muestra el formulario.
  const showForm = session.signedOut || session.error !== null;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-4">
      <div>
        <PageTitle>Iniciar sesión</PageTitle>
        <p className="text-sm text-slate-600">Sistema de administración de tutorías · UPSLP</p>
      </div>
      {showForm ? (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Correo electrónico"
              type="email"
              name="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Contraseña"
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <ErrorMessage>{error ?? session.error}</ErrorMessage>
            <Button type="submit" disabled={sending} className="w-full">
              {sending ? 'Entrando…' : 'Entrar'}
            </Button>
          </form>
        </Card>
      ) : (
        <Loading />
      )}
    </main>
  );
}
