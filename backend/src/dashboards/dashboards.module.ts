import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Assignment } from '../assignments/assignment.entity';
import { Period } from '../periods/period.entity';
import { Tutoria } from '../tutorias/tutoria.entity';
import { UsersModule } from '../users/users.module';
import { DocenteDashboardController } from './docente-dashboard.controller';
import { DocenteDashboardService } from './docente-dashboard.service';

@Module({
  imports: [TypeOrmModule.forFeature([Period, Assignment, Tutoria]), UsersModule, AuthModule],
  controllers: [DocenteDashboardController],
  providers: [DocenteDashboardService],
})
export class DashboardsModule {}
