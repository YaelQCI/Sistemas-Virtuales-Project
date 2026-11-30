import { Tutoria } from './tutoria.entity';

export interface TutoriaResponse {
  id: string;
  periodId: string;
  studentId: string;
  teacherId: string;
  contactNumber: number;
  date: string;
  topic: string;
  durationMinutes: number;
  summary: string;
}

export function toTutoriaResponse(tutoria: Tutoria): TutoriaResponse {
  return {
    id: tutoria.id,
    periodId: tutoria.periodId,
    studentId: tutoria.studentId,
    teacherId: tutoria.teacherId,
    contactNumber: tutoria.contactNumber,
    date: tutoria.date,
    topic: tutoria.topic,
    durationMinutes: tutoria.durationMinutes,
    summary: tutoria.summary,
  };
}

/** Tutoría como la consulta el docente asignado. */
export interface TeacherTutoriaResponse extends TutoriaResponse {
  /** Docente que la registró; puede no ser quien consulta. */
  teacherName: string;
  hasPdf: boolean;
  /** Quien consulta puede editarla y adjuntar o reemplazar su PDF. */
  canEdit: boolean;
}
