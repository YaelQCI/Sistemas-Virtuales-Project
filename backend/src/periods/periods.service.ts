import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreatePeriodDto } from './dto/create-period.dto';
import { Period } from './period.entity';
import { PeriodStatus } from './period-status.enum';

@Injectable()
export class PeriodsService {
  constructor(@InjectRepository(Period) private readonly periods: Repository<Period>) {}

  create(input: CreatePeriodDto): Promise<Period> {
    const period = this.periods.create({
      name: input.name,
      startDate: input.startDate,
      endDate: input.endDate,
      status: PeriodStatus.ABIERTO,
    });
    return this.periods.save(period);
  }
}
