'use client';

import { useState } from 'react';
import { Button, Card, EmptyState, ErrorMessage, Loading, PageTitle } from '../../components/ui';
import { apiDownload } from '../../lib/api';
import { saveBlob } from '../../lib/download';
import { HistorialAlumno, TutoriaHistorial } from '../../lib/historial';
import { useApiData } from '../../lib/useApiData';

export default function HistoryPage() {
  const { data, error, loading } = useApiData<HistorialAlumno>('/student-history');
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  async function handleDownload(tutoria: TutoriaHistorial) {
    if (!tutoria.pdfUrl) return;
    setDownloadError(null);
    setDownloading(tutoria.id);
    const result = await apiDownload(tutoria.pdfUrl);
    setDownloading(null);
    if (result.ok) saveBlob(result.data, `tutoria-contacto-${tutoria.contactNumber}.pdf`);
    else setDownloadError(result.message);
  }

  return (
    <>
      <PageTitle>Mi historial de tutorías</PageTitle>
      <ErrorMessage>{error ?? downloadError}</ErrorMessage>
      {loading && <Loading />}

      {data && (
        <>
          <Card title="Avance del semestre">
            <p>
              Contactos completados: {data.avance.contactosCompletados} de {data.avance.contactosTotales}
            </p>
          </Card>

          <Card title="Tutorías">
            {data.tutorias.length === 0 ? (
              <EmptyState>Aún no tiene tutorías registradas en este periodo.</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-200">
                {data.tutorias.map((tutoria) => (
                  <li key={tutoria.id} className="space-y-1 break-words py-3 first:pt-0 last:pb-0">
                    <p>
                      <strong>Contacto {tutoria.contactNumber}</strong> · {tutoria.date}
                    </p>
                    <p>Tema: {tutoria.topic}</p>
                    <p>Resumen: {tutoria.summary}</p>
                    {tutoria.pdfUrl ? (
                      <Button
                        variant="secondary"
                        onClick={() => handleDownload(tutoria)}
                        disabled={downloading === tutoria.id}
                      >
                        {downloading === tutoria.id ? 'Descargando…' : 'Descargar PDF'}
                      </Button>
                    ) : (
                      <EmptyState>Sin PDF adjunto</EmptyState>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
