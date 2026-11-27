import { Assignment } from './assignment.entity';

export interface AssignmentResponse {
  id: string;
  periodId: string;
  studentId: string;
  teacherId: string;
}

export function toAssignmentResponse(assignment: Assignment): AssignmentResponse {
  return {
    id: assignment.id,
    periodId: assignment.periodId,
    studentId: assignment.studentId,
    teacherId: assignment.teacherId,
  };
}
