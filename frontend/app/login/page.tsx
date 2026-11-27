'use client';

import { FormEvent, useState } from 'react';
import { iniciarSesion } from '../lib/auth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [sesionIniciada, setSesionIniciada] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setEnviando(true);
    const resultado = await iniciarSesion(email, password);
    setEnviando(false);
    if (resultado.ok) {
      setSesionIniciada(true);
    } else {
      setError(resultado.mensaje);
    }
  }

  return (
    <main>
      <h1>Iniciar sesión</h1>
      {sesionIniciada && <p role="status">Sesión iniciada correctamente.</p>}
      <form onSubmit={handleSubmit}>
        <label>
          Correo electrónico
          <input
            type="email"
            name="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  );
}
