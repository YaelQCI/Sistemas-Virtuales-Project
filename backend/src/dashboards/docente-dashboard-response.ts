export interface StudentProgress {
  studentId: string;
  name: string;
  /** Contactos completados de tres (1, 2 y 3) en el periodo, entre 0 y 3. */
  completedContacts: number;
}

export interface StudentWithoutTutorias {
  studentId: string;
  name: string;
}

export interface TutoriasPorMes {
  /** Mes en formato AAAA-MM. */
  month: string;
  count: number;
}

export interface DocenteDashboardResponse {
  periodId: string;
  students: StudentProgress[];
  studentsWithoutTutorias: StudentWithoutTutorias[];
  /** Tutorías registradas por el docente en el periodo, agrupadas por mes (orden ascendente). */
  tutoriasPorMes: TutoriasPorMes[];
  /** Horas totales de tutoría de los alumnos asignados, redondeadas a dos decimales. */
  totalHours: number;
  /** Horas totales entre el número de alumnos asignados, redondeadas a dos decimales. */
  averageHoursPerStudent: number;
}
