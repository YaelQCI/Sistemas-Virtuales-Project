import type { AvanceAlumno } from './dashboard-docente';

export type AdminDashboard = {
  periodId: string;
  /** Alumnos asignados en el periodo agrupados por contactos completados (0 a 3). */
  distribution: { completedContacts: number; students: number }[];
  teachers: { teacherId: string; name: string; students: AvanceAlumno[] }[];
};
