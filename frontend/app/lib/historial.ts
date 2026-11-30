export type TutoriaHistorial = {
  id: string;
  periodId: string;
  contactNumber: number;
  date: string;
  topic: string;
  summary: string;
  pdfUrl: string | null;
};

export type HistorialAlumno = {
  periodId: string | null;
  avance: { contactosCompletados: number; contactosTotales: number };
  tutorias: TutoriaHistorial[];
};
