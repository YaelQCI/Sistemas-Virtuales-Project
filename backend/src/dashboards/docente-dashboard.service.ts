import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Assignment } from '../assignments/assignment.entity';
import { PERIODO_NO_ENCONTRADO } from '../assignments/assignments.service';
import { Period } from '../periods/period.entity';
import { Tutoria } from '../tutorias/tutoria.entity';
import { UsersService } from '../users/users.service';
import { DocenteDashboardResponse } from './docente-dashboard-response';

/** Contactos que cuentan para el avance del alumno (de tres). */
const CONTACTOS_DEL_SEMESTRE = [1, 2, 3];

/**
 * Cálculo del dashboard del docente. Solo lee datos del periodo indicado y de
 * los alumnos asignados al docente en ese periodo. Las métricas adicionales
 * (tutorías por mes, horas) se agregan aquí en el ticket de métricas.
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
    const tutorias = await this.tutorias.find({ where: { periodId, teacherId } });

    const students = await Promise.all(
      assignments.map(async (assignment) => ({
        studentId: assignment.studentId,
        name: (await this.users.findById(assignment.studentId))?.name ?? '',
        completedContacts: countCompletedContacts(tutorias, assignment.studentId),
      })),
    );
    students.sort((a, b) => a.name.localeCompare(b.name, 'es'));

    return {
      periodId,
      students,
      studentsWithoutTutorias: students
        .filter((student) => !tutorias.some((tutoria) => tutoria.studentId === student.studentId))
        .map(({ studentId, name }) => ({ studentId, name })),
    };
  }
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
