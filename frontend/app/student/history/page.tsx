'use client';

import { useState } from 'react';
import { PeriodSelect } from '../../components/PeriodSelect';
import { Button, Card, EmptyState, ErrorMessage, Loading, PageTitle } from '../../components/ui';
import { HistorialAlumno } from '../../lib/historial';
import { usePeriodSelection } from '../../lib/periods';
import { useApiData } from '../../lib/useApiData';
import { usePdfDownload } from '../../lib/usePdfDownload';

export default function HistoryPage() {
  const selection = usePeriodSelection();

  return (
    <>
      <PageTitle>Mi historial de tutorías</PageTitle>
      <PeriodSelect selection={selection} />
      {/* La key descarta los avisos de descarga al cambiar de periodo. */}
      {selection.periodId && <PeriodHistory key={selection.periodId} periodId={selection.periodId} />}
    </>
  );
}

/** Avance y tutorías del alumno autenticado en un periodo. */
function PeriodHistory({ periodId }: { periodId: string }) {
  const { data, error, loading } = useApiData<HistorialAlumno>(`/student-history?periodId=${periodId}`);
  const pdf = usePdfDownload();

  return (
    <>
      <ErrorMessage>{error ?? pdf.error}</ErrorMessage>
      {loading && <Loading />}

      {data && (
        <>
          <Card title="Avance del periodo">
            <p className="text-3xl font-semibold text-slate-900">
              {data.avance.contactosCompletados}/{data.avance.contactosTotales}
            </p>
            <p className="mb-2 text-sm text-slate-500">contactos completados</p>
            <progress
              aria-label="Avance del periodo"
              className="w-full accent-orangeupslp"
              value={data.avance.contactosCompletados}
              max={data.avance.contactosTotales}
            />
          </Card>

          <Card title="Tutorías">
            {data.tutorias.length === 0 ? (
              <EmptyState>No hay tutorías registradas en este periodo.</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-200">
                {data.tutorias.map((tutoria) => (
                  <li key={tutoria.id} className="space-y-1 break-words py-3 first:pt-0 last:pb-0">
                    <p>
                      <strong>Contacto {tutoria.contactNumber}</strong> · {tutoria.date}
                    </p>
                    <p>Tema: {tutoria.topic}</p>
                    <p className="whitespace-pre-line">Resumen: {tutoria.summary}</p>
                    {tutoria.pdfUrl ? (
                      <Button
                        variant="secondary"
                        onClick={() => pdf.download(tutoria.id, tutoria.pdfUrl!, tutoria.contactNumber)}
                        disabled={pdf.downloading !== null}
                      >
                        {pdf.downloading === tutoria.id ? 'Descargando…' : 'Descargar PDF'}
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
