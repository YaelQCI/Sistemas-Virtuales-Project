import { Tutoria } from '../tutorias/tutoria.entity';

export interface StudentHistoryItemResponse {
  id: string;
  periodId: string;
  contactNumber: number;
  date: string;
  topic: string;
  summary: string;
  /** Ruta del PDF adjunto (ticket 10); null si la tutoría no tiene adjunto. */
  pdfUrl: string | null;
}

export function toStudentHistoryItem(tutoria: Tutoria): StudentHistoryItemResponse {
  return {
    id: tutoria.id,
    periodId: tutoria.periodId,
    contactNumber: tutoria.contactNumber,
    date: tutoria.date,
    topic: tutoria.topic,
    summary: tutoria.summary,
    pdfUrl: tutoria.pdfPath ? `/tutorias/${tutoria.id}/pdf` : null,
  };
}
