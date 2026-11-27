'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { DatosPerfil, PerfilAlumno, guardarPerfil, obtenerPerfil } from '../lib/perfil';

const SIN_DATO = 'Sin registrar';

export default function PerfilPage() {
  const [perfil, setPerfil] = useState<PerfilAlumno | null>(null);
  const [matricula, setMatricula] = useState('');
  const [carrera, setCarrera] = useState('');
  const [semestre, setSemestre] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function cargar(datos: PerfilAlumno) {
    setPerfil(datos);
    setMatricula(datos.matricula ?? '');
    setCarrera(datos.carrera ?? '');
    setSemestre(datos.semestre?.toString() ?? '');
  }

  useEffect(() => {
    obtenerPerfil().then((resultado) => {
      if (resultado.ok) {
        cargar(resultado.perfil);
      } else {
        setError(resultado.mensaje);
      }
    });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMensaje(null);
    setEnviando(true);
    const datos: DatosPerfil = { matricula, carrera, semestre: Number(semestre) };
    const resultado = await guardarPerfil(datos);
    setEnviando(false);
    if (resultado.ok) {
      cargar(resultado.perfil);
      setMensaje('Perfil guardado correctamente.');
    } else {
      setError(resultado.mensaje);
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
          {mensaje && <p role="status">{mensaje}</p>}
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
            <button type="submit" disabled={enviando}>
              {enviando ? 'Guardando…' : 'Guardar perfil'}
            </button>
          </form>
        </>
      )}
    </main>
  );
}
