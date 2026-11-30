'use client';

import { ChangeEvent, useState } from 'react';
import { Button, EmptyState, ErrorMessage, Input, SuccessMessage } from '../../components/ui';
import { apiDownload, apiRequest } from '../../lib/api';
import { saveBlob } from '../../lib/download';
import { Tutoria } from '../../lib/tutorias';

/** Mismo límite y mensaje que la API; evita subir en vano un archivo grande. */
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const PDF_TOO_LARGE = 'El archivo excede el tamaño máximo de 10 MB';

type Props = {
  tutoria: Tutoria;
  /** Se llama tras adjuntar o reemplazar, para volver a cargar las tutorías. */
  onUploaded: () => void;
};

/** PDF de una tutoría: descarga y, si se puede editar, adjuntar o reemplazar. */
export function TutoriaPdf({ tutoria, onUploaded }: Props) {
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState<'download' | 'upload' | null>(null);

  function start(action: 'download' | 'upload') {
    setError('');
    setSuccess('');
    setBusy(action);
  }

  async function handleDownload() {
    start('download');
    const result = await apiDownload(`/tutorias/${tutoria.id}/pdf`);
    setBusy(null);
    if (result.ok) saveBlob(result.data, `tutoria-contacto-${tutoria.contactNumber}.pdf`);
    else setError(result.message);
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Vacía el campo para poder volver a elegir el mismo archivo.
    input.value = '';
    if (!file) return;

    start('upload');
    if (file.size > MAX_PDF_BYTES) {
      setBusy(null);
      setError(PDF_TOO_LARGE);
      return;
    }
    const body = new FormData();
    body.append('file', file);
    const result = await apiRequest(`/tutorias/${tutoria.id}/pdf`, { method: 'POST', body });
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setSuccess(tutoria.hasPdf ? 'PDF reemplazado.' : 'PDF adjuntado.');
    onUploaded();
  }

  return (
    <div className="space-y-2">
      {tutoria.hasPdf ? (
        <Button variant="secondary" onClick={handleDownload} disabled={busy !== null}>
          {busy === 'download' ? 'Descargando…' : 'Descargar PDF'}
        </Button>
      ) : (
        <EmptyState>Sin PDF adjunto</EmptyState>
      )}
      {tutoria.canEdit && (
        <Input
          label={`${tutoria.hasPdf ? 'Reemplazar' : 'Adjuntar'} PDF (máximo 10 MB)`}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleUpload}
          disabled={busy !== null}
        />
      )}
      {busy === 'upload' && <EmptyState>Subiendo…</EmptyState>}
      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{success}</SuccessMessage>
    </div>
  );
}
