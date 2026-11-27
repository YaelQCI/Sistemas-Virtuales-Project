import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreatePeriodDto } from './dto/create-period.dto';
import { PeriodsService } from './periods.service';
import { PeriodResponse, toPeriodResponse } from './period-response';

@Controller('periods')
@UseGuards(JwtAuthGuard)
export class PeriodsController {
  constructor(private readonly periods: PeriodsService) {}

  @Post()
  async create(@Body() body: CreatePeriodDto): Promise<PeriodResponse> {
    return toPeriodResponse(await this.periods.create(body));
  }
}
