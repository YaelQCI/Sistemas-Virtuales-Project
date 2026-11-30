import { Period } from './period.entity';
import { PeriodStatus } from './period-status.enum';

export interface PeriodResponse {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
}

export function toPeriodResponse(period: Period): PeriodResponse {
  return {
    id: period.id,
    name: period.name,
    startDate: period.startDate,
    endDate: period.endDate,
    status: period.status,
  };
}
