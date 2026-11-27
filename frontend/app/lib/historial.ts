import { API_URL, MENSAJE_GENERICO, extraerMensaje, obtenerAccessToken } from './auth';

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

export type ResultadoHistorial = { ok: true; historial: HistorialAlumno } | { ok: false; mensaje: string };

const MENSAJE_SIN_SESION = 'Inicie sesión para consultar su historial de tutorías';
const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor. Intente más tarde';

export async function obtenerHistorial(): Promise<ResultadoHistorial> {
  const token = obtenerAccessToken();
  if (!token) {
    return { ok: false, mensaje: MENSAJE_SIN_SESION };
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/student-history`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return { ok: false, mensaje: MENSAJE_SIN_CONEXION };
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, mensaje: extraerMensaje(body) || MENSAJE_GENERICO };
  }
  return { ok: true, historial: body as HistorialAlumno };
}
