import { IsOptional, IsUUID } from 'class-validator';

export class ListAssignmentsQueryDto {
  @IsUUID('all', { message: 'El periodo no es válido' })
  periodId: string;

  @IsOptional()
  @IsUUID('all', { message: 'El docente no es válido' })
  teacherId?: string;

  @IsOptional()
  @IsUUID('all', { message: 'El alumno no es válido' })
  studentId?: string;
}
