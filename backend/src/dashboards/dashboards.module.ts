import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Assignment } from '../assignments/assignment.entity';
import { Period } from '../periods/period.entity';
import { Tutoria } from '../tutorias/tutoria.entity';
import { User } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { DashboardsController } from './dashboards.controller';
import { DashboardsService } from './dashboards.service';
import { DocenteDashboardController } from './docente-dashboard.controller';
import { DocenteDashboardService } from './docente-dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([Period, Assignment, Tutoria, User]), UsersModule, AuthModule],
  controllers: [DashboardsController, DocenteDashboardController],
  providers: [DashboardsService, DocenteDashboardService],
})
export class DashboardsModule {}
