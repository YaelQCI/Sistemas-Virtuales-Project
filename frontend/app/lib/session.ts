/** Tokens de la sesión, guardados en el navegador. */
export type Tokens = { accessToken: string; refreshToken: string };

const TOKENS_KEY = 'tutorias.sesion';

// Respaldo por si el navegador no permite usar localStorage: dura mientras la página siga abierta.
let memoryTokens: Tokens | null = null;
const listeners = new Set<() => void>();

export function getTokens(): Tokens | null {
  try {
    const stored = window.localStorage.getItem(TOKENS_KEY);
    return stored ? (JSON.parse(stored) as Tokens) : null;
  } catch {
    return memoryTokens;
  }
}

export function saveTokens(tokens: Tokens): void {
  memoryTokens = tokens;
  try {
    window.localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  } catch {
    // Queda la copia en memoria.
  }
}

export function clearSession(): void {
  memoryTokens = null;
  try {
    window.localStorage.removeItem(TOKENS_KEY);
  } catch {
    // Queda borrada la copia en memoria.
  }
  listeners.forEach((listener) => listener());
}

/** Avisa cuando la sesión se cierra en esta pestaña o cambia en otra. Devuelve cómo dejar de escuchar. */
export function onSessionChange(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === TOKENS_KEY || event.key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
