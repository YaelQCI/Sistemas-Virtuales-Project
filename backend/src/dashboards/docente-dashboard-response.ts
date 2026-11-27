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

export interface DocenteDashboardResponse {
  periodId: string;
  students: StudentProgress[];
  studentsWithoutTutorias: StudentWithoutTutorias[];
}
