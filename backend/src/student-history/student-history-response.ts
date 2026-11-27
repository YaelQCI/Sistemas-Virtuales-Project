import { Tutoria } from '../tutorias/tutoria.entity';

export interface StudentHistoryItemResponse {
  id: string;
  periodId: string;
  contactNumber: number;
  date: string;
  topic: string;
  summary: string;
  /** Reservado para el adjunto PDF (ticket 10). Siempre nulo hasta que exista el adjunto. */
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
    pdfUrl: null,
  };
}
