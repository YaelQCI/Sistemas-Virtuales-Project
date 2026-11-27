'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HistorialAlumno, obtenerHistorial } from '../lib/historial';

const SIN_PDF = 'Sin PDF adjunto';

export default function HistorialPage() {
  const [historial, setHistorial] = useState<HistorialAlumno | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    obtenerHistorial().then((resultado) => {
      if (resultado.ok) {
        setHistorial(resultado.historial);
      } else {
        setError(resultado.mensaje);
      }
    });
  }, []);

  return (
    <main>
      <h1>Mi historial de tutorías</h1>

      {error && <p role="alert">{error}</p>}
      {error === 'Inicie sesión para consultar su historial de tutorías' && (
        <p>
          <Link href="/login">Ir a inicio de sesión</Link>
        </p>
      )}

      {historial && (
        <>
          <section aria-label="Avance del semestre">
            <p>
              Contactos completados: {historial.avance.contactosCompletados} de {historial.avance.contactosTotales}
            </p>
          </section>

          <section aria-label="Tutorías">
            {historial.tutorias.length === 0 ? (
              <p>Aún no tiene tutorías registradas en este periodo.</p>
            ) : (
              <ul>
                {historial.tutorias.map((tutoria) => (
                  <li key={tutoria.id}>
                    <p>
                      <strong>Contacto {tutoria.contactNumber}</strong> · {tutoria.date}
                    </p>
                    <p>Tema: {tutoria.topic}</p>
                    <p>Resumen: {tutoria.summary}</p>
                    <p>{tutoria.pdfUrl ? <a href={tutoria.pdfUrl}>Ver PDF</a> : SIN_PDF}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
