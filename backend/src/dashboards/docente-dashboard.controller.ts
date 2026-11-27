import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { DocenteDashboardResponse } from './docente-dashboard-response';
import { DocenteDashboardService } from './docente-dashboard.service';
import { DocenteDashboardQueryDto } from './dto/docente-dashboard-query.dto';

@Controller('dashboards/docente')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DOCENTE)
export class DocenteDashboardController {
  constructor(private readonly dashboard: DocenteDashboardService) {}

  @Get()
  async get(
    @Req() request: AuthenticatedRequest,
    @Query() query: DocenteDashboardQueryDto,
  ): Promise<DocenteDashboardResponse> {
    return this.dashboard.build(request.user.id, query.periodId);
  }
}
