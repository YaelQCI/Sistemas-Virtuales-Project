import { IsUUID } from 'class-validator';

export class ReassignAssignmentDto {
  @IsUUID('all', { message: 'El docente no es válido' })
  teacherId: string;
}
