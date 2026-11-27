import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Period } from '../periods/period.entity';
import { PeriodStatus } from '../periods/period-status.enum';
import { User } from '../users/user.entity';
import { UserRole } from '../users/user-role.enum';
import { UsersService } from '../users/users.service';
import { Assignment } from './assignment.entity';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { ListAssignmentsQueryDto } from './dto/list-assignments-query.dto';
import { ReassignAssignmentDto } from './dto/reassign-assignment.dto';

export const PERIODO_NO_ENCONTRADO = 'Periodo no encontrado';
export const PERIODO_CERRADO = 'El periodo está cerrado';
export const ALUMNO_NO_VALIDO = 'El alumno no es válido';
export const DOCENTE_NO_VALIDO = 'El docente no es válido';
export const ALUMNO_YA_ASIGNADO = 'El alumno ya tiene un docente asignado en este periodo';
export const ASIGNACION_NO_ENCONTRADA = 'Asignación no encontrada';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class AssignmentsService {
  constructor(
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    @InjectRepository(Period) private readonly periods: Repository<Period>,
    private readonly users: UsersService,
  ) {}

  async create(input: CreateAssignmentDto): Promise<Assignment> {
    const period = await this.findOpenPeriod(input.periodId);

    await this.requireActiveUser(input.studentId, UserRole.ALUMNO, ALUMNO_NO_VALIDO);
    await this.requireActiveUser(input.teacherId, UserRole.DOCENTE, DOCENTE_NO_VALIDO);

    if (await this.assignments.findOneBy({ periodId: period.id, studentId: input.studentId })) {
      throw new ConflictException(ALUMNO_YA_ASIGNADO);
    }

    try {
      return await this.assignments.save(
        this.assignments.create({
          periodId: period.id,
          studentId: input.studentId,
          teacherId: input.teacherId,
        }),
      );
    } catch (error) {
      // Dos altas simultáneas para el mismo alumno y periodo: la restricción única decide.
      if (isUniqueViolation(error)) {
        throw new ConflictException(ALUMNO_YA_ASIGNADO);
      }
      throw error;
    }
  }

  async reassign(id: string, input: ReassignAssignmentDto): Promise<Assignment> {
    const assignment = await this.assignments.findOneBy({ id });
    if (!assignment) throw new NotFoundException(ASIGNACION_NO_ENCONTRADA);
    await this.findOpenPeriod(assignment.periodId);

    await this.requireActiveUser(input.teacherId, UserRole.DOCENTE, DOCENTE_NO_VALIDO);

    assignment.teacherId = input.teacherId;
    return this.assignments.save(assignment);
  }

  async list(query: ListAssignmentsQueryDto): Promise<Assignment[]> {
    const period = await this.periods.findOneBy({ id: query.periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);

    return this.assignments.find({
      where: {
        periodId: query.periodId,
        ...(query.teacherId ? { teacherId: query.teacherId } : {}),
        ...(query.studentId ? { studentId: query.studentId } : {}),
      },
      order: { createdAt: 'ASC' },
    });
  }

  /** Devuelve el periodo si existe y está abierto; si no, lanza el error correspondiente. */
  private async findOpenPeriod(periodId: string): Promise<Period> {
    const period = await this.periods.findOneBy({ id: periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    if (period.status === PeriodStatus.CERRADO) throw new ConflictException(PERIODO_CERRADO);
    return period;
  }

  private async requireActiveUser(id: string, role: UserRole, message: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user || !user.active || user.role !== role) throw new BadRequestException(message);
    return user;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (error as { driverError?: { code?: string } }).driverError?.code === UNIQUE_VIOLATION;
}
