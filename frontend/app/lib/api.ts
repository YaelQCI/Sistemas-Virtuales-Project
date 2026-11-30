import { Tokens, clearSession, getTokens, saveTokens } from './session';

/**
 * Cliente de la API. Todas las pantallas llaman por aquí: agrega el token de
 * acceso, lo renueva cuando vence y cierra la sesión si la renovación venció.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/** `status` es 0 cuando no hubo respuesta del servidor. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; message: string; status: number };

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Un objeto se envía como JSON; un FormData (archivos) se envía tal cual. */
  body?: object | FormData;
};

const NO_CONNECTION = 'No se pudo conectar con el servidor. Intente más tarde';
const NO_SESSION = 'Inicie sesión para continuar';
const GENERIC_ERROR = 'Ocurrió un error. Intente de nuevo';

/** Convierte el mensaje de error de la API (texto o lista de validaciones) en un texto. */
function errorMessage(body: unknown): string {
  const message = (body as { message?: unknown } | null)?.message;
  if (Array.isArray(message)) return message.join('. ');
  return typeof message === 'string' ? message : GENERIC_ERROR;
}

async function send(path: string, options: RequestOptions, accessToken?: string): Promise<Response | null> {
  const headers: Record<string, string> = {};
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    return await fetch(`${API_URL}${path}`, { method: options.method ?? 'GET', headers, body });
  } catch {
    return null;
  }
}

async function failure(response: Response | null): Promise<ApiResult<never>> {
  if (!response) return { ok: false, message: NO_CONNECTION, status: 0 };
  const body = await response.json().catch(() => null);
  return { ok: false, message: errorMessage(body), status: response.status };
}

let renewal: { refreshToken: string; done: Promise<Response | null> } | null = null;

async function requestNewAccessToken(refreshToken: string): Promise<Response | null> {
  const response = await send('/auth/refresh', { method: 'POST', body: { refreshToken } });
  // Si mientras tanto se cerró o cambió la sesión, la respuesta ya no aplica.
  if (getTokens()?.refreshToken !== refreshToken) return response;
  if (response?.ok) {
    const { accessToken } = (await response.clone().json()) as { accessToken: string };
    saveTokens({ accessToken, refreshToken });
  } else if (response?.status === 400 || response?.status === 401) {
    clearSession();
  }
  return response;
}

/** Renueva el token de acceso. Varias peticiones simultáneas comparten la misma renovación. */
async function renew({ refreshToken }: Tokens): Promise<Response | null> {
  if (renewal?.refreshToken !== refreshToken) {
    const done = requestNewAccessToken(refreshToken).finally(() => {
      renewal = null;
    });
    renewal = { refreshToken, done };
  }
  const response = await renewal.done;
  return response?.clone() ?? null;
}

async function authorizedFetch(path: string, options: RequestOptions): Promise<ApiResult<Response>> {
  const noSession = { ok: false, message: NO_SESSION, status: 401 } as const;
  const tokens = getTokens();
  if (!tokens) return noSession;

  let response = await send(path, options, tokens.accessToken);
  if (response?.status === 401) {
    // Otra petición pudo haber renovado ya el token; en ese caso basta con repetir.
    if (getTokens()?.accessToken === tokens.accessToken) {
      const renewed = await renew(tokens);
      if (!renewed?.ok) return failure(renewed);
    }
    const current = getTokens();
    if (current?.refreshToken !== tokens.refreshToken) return noSession;
    response = await send(path, options, current.accessToken);
    if (response?.status === 401) clearSession();
  }

  return response?.ok ? { ok: true, data: response } : failure(response);
}

/** Petición autenticada que responde JSON. */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const result = await authorizedFetch(path, options);
  if (!result.ok) return result;
  return { ok: true, data: (await result.data.json().catch(() => null)) as T };
}

/** Descarga autenticada de un archivo. Un enlace directo (<a href>) no envía el token. */
export async function apiDownload(path: string): Promise<ApiResult<Blob>> {
  const result = await authorizedFetch(path, {});
  if (!result.ok) return result;
  return { ok: true, data: await result.data.blob() };
}

export async function login(email: string, password: string): Promise<ApiResult<null>> {
  const response = await send('/auth/login', { method: 'POST', body: { email, password } });
  if (!response?.ok) return failure(response);
  saveTokens((await response.json()) as Tokens);
  return { ok: true, data: null };
}
