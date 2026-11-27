import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Assignment } from '../assignments/assignment.entity';
import { Period } from '../periods/period.entity';
import { UsersModule } from '../users/users.module';
import { Tutoria } from './tutoria.entity';
import { TutoriaPdfStorage } from './tutoria-pdf-storage.service';
import { TutoriasController } from './tutorias.controller';
import { TutoriasService } from './tutorias.service';

@Module({
  imports: [TypeOrmModule.forFeature([Tutoria, Period, Assignment]), UsersModule, AuthModule],
  controllers: [TutoriasController],
  providers: [TutoriasService, TutoriaPdfStorage],
})
export class TutoriasModule {}
