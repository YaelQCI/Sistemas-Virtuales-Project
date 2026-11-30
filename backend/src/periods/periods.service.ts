import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../database/unique-violation';
import { CreatePeriodDto } from './dto/create-period.dto';
import { Period } from './period.entity';
import { PeriodStatus } from './period-status.enum';

const FECHA_NO_VALIDA_INICIO = 'La fecha de inicio no es válida';
const FECHA_NO_VALIDA_FIN = 'La fecha de fin no es válida';
const FIN_ANTES_DE_INICIO = 'La fecha de fin debe ser posterior a la de inicio';
const OPEN_PERIOD_EXISTS = 'Ya hay un periodo abierto. Ciérrelo antes de crear otro';

/** Comprueba que la fecha YYYY-MM-DD exista en el calendario (rechaza p. ej. 2026-02-30). */
function isRealDate(fecha: string): boolean {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const date = new Date(Date.UTC(anio, mes - 1, dia));
  return date.getUTCFullYear() === anio && date.getUTCMonth() === mes - 1 && date.getUTCDate() === dia;
}

@Injectable()
export class PeriodsService {
  constructor(@InjectRepository(Period) private readonly periods: Repository<Period>) {}

  list(): Promise<Period[]> {
    return this.periods.find({ order: { startDate: 'DESC' } });
  }

  async close(id: string): Promise<Period> {
    const period = await this.periods.findOneBy({ id });
    if (!period) throw new NotFoundException('Periodo no encontrado');
    if (period.status === PeriodStatus.CERRADO) throw new ConflictException('El periodo ya está cerrado');

    period.status = PeriodStatus.CERRADO;
    return this.periods.save(period);
  }

  async create(input: CreatePeriodDto): Promise<Period> {
    const errors: string[] = [];
    if (!isRealDate(input.startDate)) errors.push(FECHA_NO_VALIDA_INICIO);
    if (!isRealDate(input.endDate)) errors.push(FECHA_NO_VALIDA_FIN);
    if (errors.length === 0 && input.endDate <= input.startDate) errors.push(FIN_ANTES_DE_INICIO);
    if (errors.length > 0) throw new BadRequestException(errors);

    const period = this.periods.create({
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      status: PeriodStatus.ABIERTO,
    });
    try {
      return await this.periods.save(period);
    } catch (error) {
      // El índice único parcial permite un solo periodo abierto, aun con altas simultáneas.
      if (isUniqueViolation(error)) throw new ConflictException(OPEN_PERIOD_EXISTS);
      throw error;
    }
  }
}
