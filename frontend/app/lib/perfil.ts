export type StudentProfile = {
  matricula: string | null;
  carrera: string | null;
  semestre: number | null;
};

export type StudentProfileInput = {
  matricula: string;
  carrera: string;
  semestre: number;
};
