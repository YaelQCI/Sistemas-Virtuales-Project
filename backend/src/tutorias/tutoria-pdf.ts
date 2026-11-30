/** Tamaño máximo de un PDF adjunto: 10 MB. */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export const PDF_NO_ADJUNTADO = 'Debe adjuntar un archivo PDF';
export const PDF_NO_VALIDO = 'El archivo debe ser un PDF';
export const PDF_DEMASIADO_GRANDE = 'El archivo excede el tamaño máximo de 10 MB';

export interface UploadedPdf {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

const PDF_SIGNATURE = Buffer.from('%PDF-');

/** Acepta solo archivos declarados como PDF cuyo contenido empieza con la firma %PDF-. */
export function isPdf(file: UploadedPdf): boolean {
  return (
    file.mimetype === 'application/pdf' &&
    file.buffer.length >= PDF_SIGNATURE.length &&
    file.buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)
  );
}
