export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

const TOKENS_KEY = 'tutorias.sesion';

export type ResultadoLogin = { ok: true } | { ok: false; mensaje: string };

const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor. Intente más tarde';
export const MENSAJE_GENERICO = 'No se pudo iniciar sesión. Intente de nuevo';

/** Convierte el mensaje de error de la API (texto o lista de validaciones) en un texto en español. */
export function extraerMensaje(body: unknown): string {
  const message = (body as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) {
    return message.join('. ');
  }
  return typeof message === 'string' ? message : MENSAJE_GENERICO;
}

export async function iniciarSesion(email: string, password: string): Promise<ResultadoLogin> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return { ok: false, mensaje: MENSAJE_SIN_CONEXION };
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, mensaje: extraerMensaje(body) };
  }

  guardarTokens(body);
  return { ok: true };
}

function guardarTokens(tokens: { accessToken: string; refreshToken: string }): void {
  try {
    window.localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  } catch {
    // Sin almacenamiento disponible la sesión solo dura mientras la página siga abierta.
  }
}

/** Token de acceso guardado tras iniciar sesión, o null si no hay sesión. */
export function obtenerAccessToken(): string | null {
  try {
    const guardado = window.localStorage.getItem(TOKENS_KEY);
    if (!guardado) {
      return null;
    }
    return (JSON.parse(guardado) as { accessToken?: string }).accessToken ?? null;
  } catch {
    return null;
  }
}
