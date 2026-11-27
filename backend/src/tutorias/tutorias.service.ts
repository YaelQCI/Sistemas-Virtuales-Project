import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Assignment } from '../assignments/assignment.entity';
import { PERIODO_CERRADO, PERIODO_NO_ENCONTRADO } from '../assignments/assignments.service';
import { Period } from '../periods/period.entity';
import { PeriodStatus } from '../periods/period-status.enum';
import { CreateTutoriaDto } from './dto/create-tutoria.dto';
import { Tutoria } from './tutoria.entity';

export const ALUMNO_NO_ASIGNADO_A_DOCENTE = 'El alumno no está asignado a este docente en el periodo';
export const CONTACTO_YA_REGISTRADO = 'Ya existe una tutoría con ese contacto para el alumno en este periodo';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class TutoriasService {
  constructor(
    @InjectRepository(Tutoria) private readonly tutorias: Repository<Tutoria>,
    @InjectRepository(Period) private readonly periods: Repository<Period>,
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
  ) {}

  async create(teacherId: string, input: CreateTutoriaDto): Promise<Tutoria> {
    const period = await this.periods.findOneBy({ id: input.periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    if (period.status === PeriodStatus.CERRADO) throw new ConflictException(PERIODO_CERRADO);

    const assignment = await this.assignments.findOneBy({
      periodId: period.id,
      studentId: input.studentId,
      teacherId,
    });
    if (!assignment) throw new ForbiddenException(ALUMNO_NO_ASIGNADO_A_DOCENTE);

    if (
      await this.tutorias.findOneBy({
        periodId: period.id,
        studentId: input.studentId,
        contactNumber: input.contactNumber,
      })
    ) {
      throw new ConflictException(CONTACTO_YA_REGISTRADO);
    }

    try {
      return await this.tutorias.save(
        this.tutorias.create({
          periodId: period.id,
          studentId: input.studentId,
          teacherId,
          contactNumber: input.contactNumber,
          date: input.date,
          topic: input.topic,
          durationMinutes: input.durationMinutes,
          summary: input.summary,
        }),
      );
    } catch (error) {
      // Dos registros simultáneos del mismo contacto: la restricción única decide.
      if ((error as { driverError?: { code?: string } }).driverError?.code === UNIQUE_VIOLATION) {
        throw new ConflictException(CONTACTO_YA_REGISTRADO);
      }
      throw error;
    }
  }
}
