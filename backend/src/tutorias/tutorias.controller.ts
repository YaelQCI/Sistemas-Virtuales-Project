import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { CreateTutoriaDto } from './dto/create-tutoria.dto';
import { TutoriaResponse, toTutoriaResponse } from './tutoria-response';
import { TutoriasService } from './tutorias.service';

@Controller('tutorias')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DOCENTE)
export class TutoriasController {
  constructor(private readonly tutorias: TutoriasService) {}

  @Post()
  async create(@Req() request: AuthenticatedRequest, @Body() body: CreateTutoriaDto): Promise<TutoriaResponse> {
    return toTutoriaResponse(await this.tutorias.create(request.user.id, body));
  }
}
