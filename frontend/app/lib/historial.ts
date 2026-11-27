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

export type ResultadoDescarga = { ok: true; blob: Blob } | { ok: false; mensaje: string };

/**
 * Descarga el PDF de una tutoría con el token de sesión en la cabecera. Un enlace
 * directo (<a href>) no envía el token, así que la API respondería 401.
 */
export async function descargarPdf(pdfUrl: string): Promise<ResultadoDescarga> {
  const token = obtenerAccessToken();
  if (!token) {
    return { ok: false, mensaje: MENSAJE_SIN_SESION };
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${pdfUrl}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return { ok: false, mensaje: MENSAJE_SIN_CONEXION };
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    return { ok: false, mensaje: extraerMensaje(body) || MENSAJE_GENERICO };
  }
  return { ok: true, blob: await response.blob() };
}
