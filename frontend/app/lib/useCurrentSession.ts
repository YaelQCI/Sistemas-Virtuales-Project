'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api';
import { CurrentUser } from './roles';
import { getTokens, onSessionChange } from './session';

type State = { user: CurrentUser | null; error: string | null; signedOut: boolean };

const CHECKING: State = { user: null, error: null, signedOut: false };
const SIGNED_OUT: State = { user: null, error: null, signedOut: true };

/** Quién tiene la sesión iniciada. Se actualiza al cerrarse la sesión o cambiar en otra pestaña. */
export function useCurrentSession() {
  const [state, setState] = useState<State>(CHECKING);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let stale = false;
    let latest = 0;

    async function check() {
      const request = ++latest;
      if (!getTokens()) {
        setState(SIGNED_OUT);
        return;
      }
      const result = await apiRequest<CurrentUser>('/auth/me');
      if (stale || request !== latest) return;
      if (result.ok) setState({ user: result.data, error: null, signedOut: false });
      else if (result.status === 401) setState(SIGNED_OUT);
      else setState((current) => (current.user ? current : { ...CHECKING, error: result.message }));
    }

    check();
    const stopListening = onSessionChange(check);
    return () => {
      stale = true;
      stopListening();
    };
  }, [version]);

  const retry = useCallback(() => {
    setState(CHECKING);
    setVersion((current) => current + 1);
  }, []);

  return { ...state, retry };
}
