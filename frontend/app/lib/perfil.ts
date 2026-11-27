import { API_URL, MENSAJE_GENERICO, extraerMensaje, obtenerAccessToken } from './auth';

export type PerfilAlumno = {
  matricula: string | null;
  carrera: string | null;
  semestre: number | null;
};

export type DatosPerfil = {
  matricula: string;
  carrera: string;
  semestre: number;
};

export type ResultadoPerfil = { ok: true; perfil: PerfilAlumno } | { ok: false; mensaje: string };

const MENSAJE_SIN_SESION = 'Inicie sesión para ver y editar su perfil';
const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor. Intente más tarde';

async function pedirPerfil(metodo: 'GET' | 'PUT', datos?: DatosPerfil): Promise<ResultadoPerfil> {
  const token = obtenerAccessToken();
  if (!token) {
    return { ok: false, mensaje: MENSAJE_SIN_SESION };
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
    return { ok: false, mensaje: MENSAJE_SIN_CONEXION };
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, mensaje: extraerMensaje(body) || MENSAJE_GENERICO };
  }
  return { ok: true, perfil: body as PerfilAlumno };
}

export const obtenerPerfil = () => pedirPerfil('GET');

export const guardarPerfil = (datos: DatosPerfil) => pedirPerfil('PUT', datos);
