import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { AdminDashboardQueryDto } from './dto/admin-dashboard-query.dto';
import { AdminDashboard, DashboardsService } from './dashboards.service';

@Controller('dashboards')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardsController {
  constructor(private readonly dashboards: DashboardsService) {}

  @Get('admin')
  @Roles(UserRole.ADMIN)
  async admin(@Query() query: AdminDashboardQueryDto): Promise<AdminDashboard> {
    return this.dashboards.adminDashboard(query.periodId);
  }
}
