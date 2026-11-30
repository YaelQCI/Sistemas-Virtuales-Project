import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Assignment } from '../assignments/assignment.entity';
import { Period } from '../periods/period.entity';
import { Tutoria } from '../tutorias/tutoria.entity';
import { UsersModule } from '../users/users.module';
import { StudentHistoryController } from './student-history.controller';
import { StudentHistoryService } from './student-history.service';

@Module({
  imports: [TypeOrmModule.forFeature([Tutoria, Period, Assignment]), UsersModule, AuthModule],
  controllers: [StudentHistoryController],
  providers: [StudentHistoryService],
})
export class StudentHistoryModule {}
