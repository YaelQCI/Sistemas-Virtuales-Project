import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Assignment } from '../assignments/assignment.entity';
import { PERIODO_NO_ENCONTRADO } from '../assignments/assignments.service';
import { Period } from '../periods/period.entity';
import { REQUIRED_CONTACTS } from '../tutorias/tutoria-contacts';
import { Tutoria } from '../tutorias/tutoria.entity';
import { StudentHistoryItemResponse, toStudentHistoryItem } from './student-history-response';

export interface StudentHistoryResponse {
  periodId: string | null;
  avance: { contactosCompletados: number; contactosTotales: number };
  tutorias: StudentHistoryItemResponse[];
}

@Injectable()
export class StudentHistoryService {
  constructor(
    @InjectRepository(Tutoria) private readonly tutorias: Repository<Tutoria>,
    @InjectRepository(Period) private readonly periods: Repository<Period>,
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
  ) {}

  /**
   * Historial y avance del alumno. Solo usa el identificador del alumno autenticado.
   * Sin periodId, toma el periodo de la asignación más reciente del alumno.
   */
  async forStudent(studentId: string, periodId?: string): Promise<StudentHistoryResponse> {
    const targetPeriodId = periodId ?? (await this.latestAssignedPeriodId(studentId));
    if (!targetPeriodId) {
      return this.build(null, []);
    }

    const period = await this.periods.findOneBy({ id: targetPeriodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);

    const tutorias = await this.tutorias.find({
      where: { studentId, periodId: period.id },
      order: { contactNumber: 'ASC' },
    });
    return this.build(period.id, tutorias);
  }

  private async latestAssignedPeriodId(studentId: string): Promise<string | null> {
    const latest = await this.assignments.findOne({ where: { studentId }, order: { createdAt: 'DESC' } });
    return latest?.periodId ?? null;
  }

  private build(periodId: string | null, tutorias: Tutoria[]): StudentHistoryResponse {
    return {
      periodId,
      avance: { contactosCompletados: tutorias.length, contactosTotales: REQUIRED_CONTACTS },
      tutorias: tutorias.map(toStudentHistoryItem),
    };
  }
}
