'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HistorialAlumno, TutoriaHistorial, descargarPdf, obtenerHistorial } from '../lib/historial';

const SIN_PDF = 'Sin PDF adjunto';

export default function HistorialPage() {
  const [historial, setHistorial] = useState<HistorialAlumno | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [descargando, setDescargando] = useState<string | null>(null);

  async function handleDescargar(tutoria: TutoriaHistorial) {
    if (!tutoria.pdfUrl) return;
    setError(null);
    setDescargando(tutoria.id);
    const resultado = await descargarPdf(tutoria.pdfUrl);
    setDescargando(null);
    if (!resultado.ok) {
      setError(resultado.mensaje);
      return;
    }
    const url = URL.createObjectURL(resultado.blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `tutoria-contacto-${tutoria.contactNumber}.pdf`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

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
                    {tutoria.pdfUrl ? (
                      <button
                        type="button"
                        onClick={() => handleDescargar(tutoria)}
                        disabled={descargando === tutoria.id}
                      >
                        {descargando === tutoria.id ? 'Descargando…' : 'Descargar PDF'}
                      </button>
                    ) : (
                      <p>{SIN_PDF}</p>
                    )}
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
