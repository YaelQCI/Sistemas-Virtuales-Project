import { Body, Controller, Get, HttpCode, HttpStatus, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { CreatePeriodDto } from './dto/create-period.dto';
import { PeriodsService } from './periods.service';
import { PeriodResponse, toPeriodResponse } from './period-response';

@Controller('periods')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class PeriodsController {
  constructor(private readonly periods: PeriodsService) {}

  /** Todos los roles consultan los periodos; crearlos y cerrarlos sigue siendo del admin. */
  @Get()
  @Roles(UserRole.ADMIN, UserRole.DOCENTE, UserRole.ALUMNO)
  async list(): Promise<PeriodResponse[]> {
    return (await this.periods.list()).map(toPeriodResponse);
  }

  @Post()
  async create(@Body() body: CreatePeriodDto): Promise<PeriodResponse> {
    return toPeriodResponse(await this.periods.create(body));
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  async close(
    @Param('id', new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException('Periodo no encontrado') }))
    id: string,
  ): Promise<PeriodResponse> {
    return toPeriodResponse(await this.periods.close(id));
  }
}
