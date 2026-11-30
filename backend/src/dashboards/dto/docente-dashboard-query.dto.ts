import { IsUUID } from 'class-validator';

export class DocenteDashboardQueryDto {
  @IsUUID('all', { message: 'El periodo no es válido' })
  periodId: string;
}
