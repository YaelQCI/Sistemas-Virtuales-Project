import { IsUUID } from 'class-validator';

export class CreateAssignmentDto {
  @IsUUID('all', { message: 'El periodo no es válido' })
  periodId: string;

  @IsUUID('all', { message: 'El alumno no es válido' })
  studentId: string;

  @IsUUID('all', { message: 'El docente no es válido' })
  teacherId: string;
}
