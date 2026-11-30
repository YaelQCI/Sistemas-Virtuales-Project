'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api';

type State<T> = { path: string | null; data: T | null; error: string | null };

/**
 * Carga los datos de una ruta GET de la API. Con `path` en null no pide nada.
 * `reload` vuelve a pedirlos (por ejemplo, después de guardar un cambio).
 */
export function useApiData<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({ path: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let stale = false;
    apiRequest<T>(path).then((result) => {
      if (stale) return;
      setState(
        result.ok ? { path, data: result.data, error: null } : { path, data: null, error: result.message },
      );
    });
    return () => {
      stale = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  // Al cambiar de ruta no se muestran los datos de la anterior.
  const current = state.path === path ? state : { data: null, error: null };

  return {
    data: current.data,
    error: current.error,
    loading: path !== null && current.data === null && current.error === null,
    reload,
  };
}
