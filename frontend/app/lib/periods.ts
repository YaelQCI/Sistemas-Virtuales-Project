'use client';

import { useState } from 'react';
import { useApiData } from './useApiData';

export type Period = {
  id: string;
  name: string;
  /** Fechas en formato YYYY-MM-DD. */
  startDate: string;
  endDate: string;
  status: 'abierto' | 'cerrado';
};

export const PERIOD_STATUS_LABELS: Record<Period['status'], string> = { abierto: 'Abierto', cerrado: 'Cerrado' };

export const isOpen = (period: Period) => period.status === 'abierto';

/**
 * Periodo que la pantalla está consultando. Mientras no se elija otro es el
 * periodo activo; si no hay ninguno abierto, el más reciente.
 * Se muestra con `<PeriodSelect>`.
 */
export function usePeriodSelection() {
  const { data, error, loading } = useApiData<Period[]>('/periods');
  const [chosenId, selectPeriod] = useState<string | null>(null);

  const periods = data ?? [];
  const period =
    periods.find((p) => p.id === chosenId) ?? periods.find(isOpen) ?? periods[0] ?? null;

  return { periods, period, periodId: period?.id ?? null, selectPeriod, error, loading };
}

export type PeriodSelection = ReturnType<typeof usePeriodSelection>;
