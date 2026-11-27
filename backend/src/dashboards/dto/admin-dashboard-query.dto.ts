import { IsUUID } from 'class-validator';

export class AdminDashboardQueryDto {
  @IsUUID('all', { message: 'El periodo no es válido' })
  periodId: string;
}
