import { IsUUID } from 'class-validator';
import { ListTeacherStudentsQueryDto } from './list-teacher-students-query.dto';

export class ListTutoriasQueryDto extends ListTeacherStudentsQueryDto {
  @IsUUID('all', { message: 'El alumno no es válido' })
  studentId: string;
}
