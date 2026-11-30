/** Mismo máximo que valida la API. */
export const MAX_DURATION_MINUTES = 480;
export const DURATION_TOO_LONG = `La duración no puede ser mayor a ${MAX_DURATION_MINUTES} minutos`;

export type TeacherStudent = {
  studentId: string;
  name: string;
};

export type Tutoria = {
  id: string;
  periodId: string;
  studentId: string;
  teacherId: string;
  /** Docente que la registró; puede no ser quien consulta. */
  teacherName: string;
  contactNumber: number;
  /** Fecha en formato YYYY-MM-DD. */
  date: string;
  topic: string;
  durationMinutes: number;
  summary: string;
  hasPdf: boolean;
  /** El docente puede editarla y adjuntar o reemplazar su PDF. */
  canEdit: boolean;
};
