import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Assignment } from '../assignments/assignment.entity';
import { PERIODO_NO_ENCONTRADO } from '../assignments/assignments.service';
import { Period } from '../periods/period.entity';
import { Tutoria } from '../tutorias/tutoria.entity';
import { UsersService } from '../users/users.service';
import { DocenteDashboardResponse, TutoriasPorMes } from './docente-dashboard-response';

/** Contactos que cuentan para el avance del alumno (de tres). */
const CONTACTOS_DEL_SEMESTRE = [1, 2, 3];

/**
 * Cálculo del dashboard del docente. Solo lee datos del periodo indicado y de
 * los alumnos asignados al docente en ese periodo.
 */
@Injectable()
export class DocenteDashboardService {
  constructor(
    @InjectRepository(Period) private readonly periods: Repository<Period>,
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    @InjectRepository(Tutoria) private readonly tutorias: Repository<Tutoria>,
    private readonly users: UsersService,
  ) {}

  async build(teacherId: string, periodId: string): Promise<DocenteDashboardResponse> {
    const period = await this.periods.findOneBy({ id: periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);

    const assignments = await this.assignments.find({ where: { periodId, teacherId } });
    // Cuentan todas las tutorías del periodo de los alumnos asignados a este docente,
    // sin importar qué docente las registró (p. ej. tras una reasignación a mitad del periodo).
    const studentIds = assignments.map((assignment) => assignment.studentId);
    const tutorias = studentIds.length
      ? await this.tutorias.find({ where: { periodId, studentId: In(studentIds) } })
      : [];

    const students = await Promise.all(
      assignments.map(async (assignment) => ({
        studentId: assignment.studentId,
        name: (await this.users.findById(assignment.studentId))?.name ?? '',
        completedContacts: countCompletedContacts(tutorias, assignment.studentId),
      })),
    );
    students.sort((a, b) => a.name.localeCompare(b.name, 'es'));

    const totalMinutes = tutorias.reduce((sum, tutoria) => sum + tutoria.durationMinutes, 0);
    const totalHours = roundHours(totalMinutes / 60);

    return {
      periodId,
      students,
      studentsWithoutTutorias: students
        .filter((student) => !tutorias.some((tutoria) => tutoria.studentId === student.studentId))
        .map(({ studentId, name }) => ({ studentId, name })),
      tutoriasPorMes: countTutoriasPorMes(tutorias),
      totalHours,
      averageHoursPerStudent: students.length ? roundHours(totalHours / students.length) : 0,
    };
  }
}

function countTutoriasPorMes(tutorias: Tutoria[]): TutoriasPorMes[] {
  const counts = new Map<string, number>();
  for (const tutoria of tutorias) {
    const month = tutoria.date.slice(0, 7);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));
}

function roundHours(hours: number): number {
  return Math.round(hours * 100) / 100;
}

function countCompletedContacts(tutorias: Tutoria[], studentId: string): number {
  const contactos = new Set(
    tutorias
      .filter((tutoria) => tutoria.studentId === studentId)
      .map((tutoria) => tutoria.contactNumber)
      .filter((contacto) => CONTACTOS_DEL_SEMESTRE.includes(contacto)),
  );
  return contactos.size;
}
