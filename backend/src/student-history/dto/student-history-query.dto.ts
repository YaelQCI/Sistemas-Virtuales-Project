import { IsOptional, IsUUID } from 'class-validator';

export class StudentHistoryQueryDto {
  @IsOptional()
  @IsUUID('all', { message: 'El periodo no es válido' })
  periodId?: string;
}
