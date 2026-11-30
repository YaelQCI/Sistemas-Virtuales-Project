import { Assignment } from './assignment.entity';

export interface AssignmentResponse {
  id: string;
  periodId: string;
  studentId: string;
  teacherId: string;
  studentName: string;
  teacherName: string;
}

/** `names` relaciona el identificador de cada usuario con su nombre. */
export function toAssignmentResponse(assignment: Assignment, names: Map<string, string>): AssignmentResponse {
  return {
    id: assignment.id,
    periodId: assignment.periodId,
    studentId: assignment.studentId,
    teacherId: assignment.teacherId,
    // Las llaves foráneas garantizan que ambos usuarios existen.
    studentName: names.get(assignment.studentId)!,
    teacherName: names.get(assignment.teacherId)!,
  };
}
