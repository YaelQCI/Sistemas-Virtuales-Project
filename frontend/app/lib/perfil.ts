import { API_URL, MENSAJE_GENERICO, extraerMensaje, obtenerAccessToken } from './auth';

export type StudentProfile = {
  matricula: string | null;
  carrera: string | null;
  semestre: number | null;
};

export type DatosPerfil = {
  matricula: string;
  carrera: string;
  semestre: number;
};

export type ResultadoPerfil = { ok: true; perfil: StudentProfile } | { ok: false; message: string };

const MENSAJE_SIN_SESION = 'Inicie sesión para ver y editar su perfil';
const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor. Intente más tarde';

async function requestProfile(metodo: 'GET' | 'PUT', datos?: DatosPerfil): Promise<ResultadoPerfil> {
  const token = obtenerAccessToken();
  if (!token) {
    return { ok: false, message: MENSAJE_SIN_SESION };
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/student-profile`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(datos ? { 'Content-Type': 'application/json' } : {}),
      },
      body: datos ? JSON.stringify(datos) : undefined,
    });
  } catch {
    return { ok: false, message: MENSAJE_SIN_CONEXION };
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, message: extraerMensaje(body) || MENSAJE_GENERICO };
  }
  return { ok: true, perfil: body as StudentProfile };
}

export const obtenerPerfil = () => requestProfile('GET');

export const guardarPerfil = (datos: DatosPerfil) => requestProfile('PUT', datos);
