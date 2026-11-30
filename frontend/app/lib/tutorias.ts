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
