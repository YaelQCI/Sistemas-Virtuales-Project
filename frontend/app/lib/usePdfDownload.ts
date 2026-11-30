'use client';

import { useState } from 'react';
import { apiDownload } from './api';
import { saveBlob } from './download';

/** Descarga del PDF de una tutoría. `downloading` es el id de la tutoría en curso. */
export function usePdfDownload() {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function download(tutoriaId: string, path: string, contactNumber: number) {
    setError(null);
    setDownloading(tutoriaId);
    const result = await apiDownload(path);
    setDownloading(null);
    if (result.ok) saveBlob(result.data, `tutoria-contacto-${contactNumber}.pdf`);
    else setError(result.message);
  }

  return { downloading, error, download, clearError: () => setError(null) };
}
