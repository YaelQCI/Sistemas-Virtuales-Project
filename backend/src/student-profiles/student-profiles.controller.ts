import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { UpsertStudentProfileDto } from './dto/upsert-student-profile.dto';
import { StudentProfile } from './student-profile.entity';
import { StudentProfilesService } from './student-profiles.service';

/** Datos del perfil que se devuelven al cliente. */
function toStudentProfileView(profile: StudentProfile | null) {
  return {
    matricula: profile?.matricula ?? null,
    carrera: profile?.carrera ?? null,
    semestre: profile?.semestre ?? null,
  };
}

/** Perfil educativo del alumno autenticado; nunca acepta un identificador de otra cuenta. */
@Controller('student-profile')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ALUMNO)
export class StudentProfilesController {
  constructor(private readonly profiles: StudentProfilesService) {}

  @Get()
  async get(@Req() request: AuthenticatedRequest) {
    return toStudentProfileView(await this.profiles.findByUserId(request.user.id));
  }

  @Put()
  async upsert(@Req() request: AuthenticatedRequest, @Body() body: UpsertStudentProfileDto) {
    return toStudentProfileView(await this.profiles.upsert(request.user.id, body));
  }
}
