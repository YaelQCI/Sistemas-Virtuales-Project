'use client';

import { useState } from 'react';
import type { ApiResult } from './api';

/** Envío de un cambio a la API: estado de envío y mensaje de éxito o de error. */
export function useSubmit() {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  /** Devuelve el resultado para que la pantalla actualice sus datos. */
  async function submit<T>(request: () => Promise<ApiResult<T>>, success: (data: T) => string) {
    setError(null);
    setMessage(null);
    setSending(true);
    const result = await request();
    setSending(false);
    if (result.ok) setMessage(success(result.data));
    else setError(result.message);
    return result;
  }

  return { error, message, sending, submit };
}
