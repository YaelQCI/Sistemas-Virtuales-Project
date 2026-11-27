import { API_URL, MENSAJE_GENERICO, extraerMensaje, obtenerAccessToken } from './auth';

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

export type ResultadoDashboard = { ok: true; dashboard: DashboardDocente } | { ok: false; message: string };

const MENSAJE_SIN_SESION = 'Inicie sesión para ver su dashboard';
const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor. Intente más tarde';

export async function fetchTeacherDashboard(periodId: string): Promise<ResultadoDashboard> {
  const token = obtenerAccessToken();
  if (!token) {
    return { ok: false, message: MENSAJE_SIN_SESION };
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/dashboards/docente?periodId=${encodeURIComponent(periodId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return { ok: false, message: MENSAJE_SIN_CONEXION };
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, message: extraerMensaje(body) || MENSAJE_GENERICO };
  }
  return { ok: true, dashboard: body as DashboardDocente };
}
