'use client';

import { PERIOD_STATUS_LABELS, PeriodSelection } from '../lib/periods';
import { EmptyState, ErrorMessage, Loading, Select } from './ui';

/** Selector de periodo. Incluye sus estados de carga, error y sin periodos. */
export function PeriodSelect({ selection }: { selection: PeriodSelection }) {
  const { periods, periodId, selectPeriod, error, loading } = selection;

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (loading) return <Loading />;
  if (!periodId) return <EmptyState>Todavía no hay periodos registrados.</EmptyState>;

  return (
    <Select label="Periodo" name="periodId" value={periodId} onChange={(e) => selectPeriod(e.target.value)}>
      {periods.map((period) => (
        <option key={period.id} value={period.id}>
          {period.name} ({PERIOD_STATUS_LABELS[period.status].toLowerCase()})
        </option>
      ))}
    </Select>
  );
}
