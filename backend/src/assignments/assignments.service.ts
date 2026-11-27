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

export const PERIODO_NO_ENCONTRADO = 'Periodo no encontrado';
export const PERIODO_CERRADO = 'El periodo está cerrado';
export const ALUMNO_NO_VALIDO = 'El alumno no es válido';
export const DOCENTE_NO_VALIDO = 'El docente no es válido';
export const ALUMNO_YA_ASIGNADO = 'El alumno ya tiene un docente asignado en este periodo';

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class AssignmentsService {
  constructor(
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    @InjectRepository(Period) private readonly periods: Repository<Period>,
    private readonly users: UsersService,
  ) {}

  async create(input: CreateAssignmentDto): Promise<Assignment> {
    const period = await this.periods.findOneBy({ id: input.periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    if (period.status === PeriodStatus.CERRADO) throw new ConflictException(PERIODO_CERRADO);

    await this.requireActiveUser(input.studentId, UserRole.ALUMNO, ALUMNO_NO_VALIDO);
    await this.requireActiveUser(input.teacherId, UserRole.DOCENTE, DOCENTE_NO_VALIDO);

    if (await this.assignments.findOneBy({ periodId: input.periodId, studentId: input.studentId })) {
      throw new ConflictException(ALUMNO_YA_ASIGNADO);
    }

    try {
      return await this.assignments.save(
        this.assignments.create({
          periodId: input.periodId,
          studentId: input.studentId,
          teacherId: input.teacherId,
        }),
      );
    } catch (error) {
      // Dos altas simultáneas para el mismo alumno y periodo: la restricción única decide.
      if ((error as { driverError?: { code?: string } }).driverError?.code === UNIQUE_VIOLATION) {
        throw new ConflictException(ALUMNO_YA_ASIGNADO);
      }
      throw error;
    }
  }

  private async requireActiveUser(id: string, role: UserRole, message: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user || !user.active || user.role !== role) throw new BadRequestException(message);
    return user;
  }
}
