import { IsUUID } from 'class-validator';

export class ListTeacherStudentsQueryDto {
  @IsUUID('all', { message: 'El periodo no es válido' })
  periodId: string;
}
