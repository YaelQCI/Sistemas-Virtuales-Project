import { API_URL, MENSAJE_GENERICO, extraerMensaje, obtenerAccessToken } from './auth';

export type AvanceAlumno = {
  studentId: string;
  name: string;
  completedContacts: number;
};

export type AlumnoSinTutorias = {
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
  studentsWithoutTutorias: AlumnoSinTutorias[];
  tutoriasPorMes: TutoriasDelMes[];
  totalHours: number;
  averageHoursPerStudent: number;
};

export type ResultadoDashboard = { ok: true; dashboard: DashboardDocente } | { ok: false; mensaje: string };

const MENSAJE_SIN_SESION = 'Inicie sesión para ver su dashboard';
const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor. Intente más tarde';

export async function obtenerDashboardDocente(periodId: string): Promise<ResultadoDashboard> {
  const token = obtenerAccessToken();
  if (!token) {
    return { ok: false, mensaje: MENSAJE_SIN_SESION };
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/dashboards/docente?periodId=${encodeURIComponent(periodId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return { ok: false, mensaje: MENSAJE_SIN_CONEXION };
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, mensaje: extraerMensaje(body) || MENSAJE_GENERICO };
  }
  return { ok: true, dashboard: body as DashboardDocente };
}
