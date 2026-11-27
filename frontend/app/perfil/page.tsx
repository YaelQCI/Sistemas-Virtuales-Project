'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { DatosPerfil, StudentProfile, guardarPerfil, obtenerPerfil } from '../lib/perfil';

const SIN_DATO = 'Sin registrar';

export default function PerfilPage() {
  const [perfil, setPerfil] = useState<StudentProfile | null>(null);
  const [matricula, setMatricula] = useState('');
  const [carrera, setCarrera] = useState('');
  const [semestre, setSemestre] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  function cargar(datos: StudentProfile) {
    setPerfil(datos);
    setMatricula(datos.matricula ?? '');
    setCarrera(datos.carrera ?? '');
    setSemestre(datos.semestre?.toString() ?? '');
  }

  useEffect(() => {
    obtenerPerfil().then((result) => {
      if (result.ok) {
        cargar(result.perfil);
      } else {
        setError(result.message);
      }
    });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSending(true);
    const datos: DatosPerfil = { matricula, carrera, semestre: Number(semestre) };
    const result = await guardarPerfil(datos);
    setSending(false);
    if (result.ok) {
      cargar(result.perfil);
      setMessage('Perfil guardado correctamente.');
    } else {
      setError(result.message);
    }
  }

  return (
    <main>
      <h1>Mi perfil educativo</h1>

      {error && <p role="alert">{error}</p>}
      {error === 'Inicie sesión para ver y editar su perfil' && (
        <p>
          <Link href="/login">Ir a inicio de sesión</Link>
        </p>
      )}

      {perfil && (
        <>
          <section aria-label="Datos registrados">
            <dl>
              <dt>Matrícula</dt>
              <dd>{perfil.matricula ?? SIN_DATO}</dd>
              <dt>Carrera</dt>
              <dd>{perfil.carrera ?? SIN_DATO}</dd>
              <dt>Semestre</dt>
              <dd>{perfil.semestre ?? SIN_DATO}</dd>
            </dl>
          </section>

          <h2>Editar datos</h2>
          {message && <p role="status">{message}</p>}
          <form onSubmit={handleSubmit}>
            <label>
              Matrícula
              <input
                type="text"
                name="matricula"
                maxLength={20}
                value={matricula}
                onChange={(e) => setMatricula(e.target.value)}
                required
              />
            </label>
            <label>
              Carrera
              <input
                type="text"
                name="carrera"
                maxLength={150}
                value={carrera}
                onChange={(e) => setCarrera(e.target.value)}
                required
              />
            </label>
            <label>
              Semestre
              <input
                type="number"
                name="semestre"
                min={1}
                max={12}
                step={1}
                value={semestre}
                onChange={(e) => setSemestre(e.target.value)}
                required
              />
            </label>
            <button type="submit" disabled={sending}>
              {sending ? 'Guardando…' : 'Guardar perfil'}
            </button>
          </form>
        </>
      )}
    </main>
  );
}
