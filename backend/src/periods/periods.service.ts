import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePeriodDto } from './dto/create-period.dto';
import { Period } from './period.entity';
import { PeriodStatus } from './period-status.enum';

const FECHA_NO_VALIDA_INICIO = 'La fecha de inicio no es válida';
const FECHA_NO_VALIDA_FIN = 'La fecha de fin no es válida';
const FIN_ANTES_DE_INICIO = 'La fecha de fin debe ser posterior a la de inicio';

/** Comprueba que la fecha YYYY-MM-DD exista en el calendario (rechaza p. ej. 2026-02-30). */
function esFechaReal(fecha: string): boolean {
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
    const errores: string[] = [];
    if (!esFechaReal(input.startDate)) errores.push(FECHA_NO_VALIDA_INICIO);
    if (!esFechaReal(input.endDate)) errores.push(FECHA_NO_VALIDA_FIN);
    if (errores.length === 0 && input.endDate <= input.startDate) errores.push(FIN_ANTES_DE_INICIO);
    if (errores.length > 0) throw new BadRequestException(errores);

    const period = this.periods.create({
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      status: PeriodStatus.ABIERTO,
    });
    return this.periods.save(period);
  }
}
