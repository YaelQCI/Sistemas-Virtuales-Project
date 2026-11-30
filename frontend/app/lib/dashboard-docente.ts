export type AvanceAlumno = {
  studentId: string;
  name: string;
  completedContacts: number;
};

export type StudentWithoutTutorias = {
  studentId: string;
  name: string;
};

export type TutoriasDelMes = {
  month: string;
  count: number;
};

export type DashboardDocente = {
  periodId: string;
  students: AvanceAlumno[];
  studentsWithoutTutorias: StudentWithoutTutorias[];
  tutoriasPorMes: TutoriasDelMes[];
  totalHours: number;
  averageHoursPerStudent: number;
};
