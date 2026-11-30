'use client';

import { ChangeEvent, useState } from 'react';
import { Button, EmptyState, ErrorMessage, Input, SuccessMessage } from '../../components/ui';
import { apiRequest } from '../../lib/api';
import { Tutoria } from '../../lib/tutorias';
import { usePdfDownload } from '../../lib/usePdfDownload';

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
  const [uploading, setUploading] = useState(false);
  const pdf = usePdfDownload();
  const busy = uploading || pdf.downloading !== null;

  function clearMessages() {
    setError('');
    setSuccess('');
    pdf.clearError();
  }

  function handleDownload() {
    clearMessages();
    pdf.download(tutoria.id, `/tutorias/${tutoria.id}/pdf`, tutoria.contactNumber);
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Vacía el campo para poder volver a elegir el mismo archivo.
    input.value = '';
    if (!file) return;

    clearMessages();
    if (file.size > MAX_PDF_BYTES) {
      setError(PDF_TOO_LARGE);
      return;
    }
    setUploading(true);
    const body = new FormData();
    body.append('file', file);
    const result = await apiRequest(`/tutorias/${tutoria.id}/pdf`, { method: 'POST', body });
    setUploading(false);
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
        <Button variant="secondary" onClick={handleDownload} disabled={busy}>
          {pdf.downloading ? 'Descargando…' : 'Descargar PDF'}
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
          disabled={busy}
        />
      )}
      {uploading && <EmptyState>Subiendo…</EmptyState>}
      <ErrorMessage>{error || pdf.error}</ErrorMessage>
      <SuccessMessage>{success}</SuccessMessage>
    </div>
  );
}
