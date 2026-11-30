import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Assignment } from '../assignments/assignment.entity';
import { PERIODO_NO_ENCONTRADO } from '../assignments/assignments.service';
import { Period } from '../periods/period.entity';
import { CONTACT_NUMBERS } from '../tutorias/tutoria-contacts';
import { Tutoria } from '../tutorias/tutoria.entity';
import { User } from '../users/user.entity';

export const CONTACTOS_DEL_PERIODO = [0, ...CONTACT_NUMBERS] as const;

export interface StudentProgress {
  studentId: string;
  name: string;
  completedContacts: number;
}

export interface AdminDashboard {
  periodId: string;
  /** Alumnos asignados en el periodo agrupados por contactos completados (0 a 3). */
  distribution: { completedContacts: number; students: number }[];
  teachers: { teacherId: string; name: string; students: StudentProgress[] }[];
}

@Injectable()
export class DashboardsService {
  constructor(
    @InjectRepository(Period) private readonly periods: Repository<Period>,
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    @InjectRepository(Tutoria) private readonly tutorias: Repository<Tutoria>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async adminDashboard(periodId: string): Promise<AdminDashboard> {
    const period = await this.periods.findOneBy({ id: periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);

    const assignments = await this.assignments.find({
      where: { periodId },
      order: { createdAt: 'ASC' },
    });
    const tutorias = await this.tutorias.find({ where: { periodId } });

    const userIds = [...new Set(assignments.flatMap((a) => [a.studentId, a.teacherId]))];
    const users = userIds.length ? await this.users.find({ where: { id: In(userIds) } }) : [];
    const nameOf = new Map(users.map((u) => [u.id, u.name]));

    const contactsByStudent = new Map<string, Set<number>>();
    for (const tutoria of tutorias) {
      const contacts = contactsByStudent.get(tutoria.studentId) ?? new Set<number>();
      contacts.add(tutoria.contactNumber);
      contactsByStudent.set(tutoria.studentId, contacts);
    }

    const progress = assignments.map((assignment) => ({
      teacherId: assignment.teacherId,
      studentId: assignment.studentId,
      name: nameOf.get(assignment.studentId) ?? '',
      completedContacts: contactsByStudent.get(assignment.studentId)?.size ?? 0,
    }));

    const distribution = CONTACTOS_DEL_PERIODO.map((completedContacts) => ({
      completedContacts,
      students: progress.filter((p) => p.completedContacts === completedContacts).length,
    }));

    const teacherIds = [...new Set(progress.map((p) => p.teacherId))];
    const teachers = teacherIds.map((teacherId) => ({
      teacherId,
      name: nameOf.get(teacherId) ?? '',
      students: progress
        .filter((p) => p.teacherId === teacherId)
        .map(({ studentId, name, completedContacts }) => ({ studentId, name, completedContacts })),
    }));

    return { periodId: period.id, distribution, teachers };
  }
}
