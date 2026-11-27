import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { StudentHistoryQueryDto } from './dto/student-history-query.dto';
import { StudentHistoryResponse, StudentHistoryService } from './student-history.service';

/** Historial y avance del alumno autenticado; nunca acepta un identificador de otra cuenta. */
@Controller('student-history')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ALUMNO)
export class StudentHistoryController {
  constructor(private readonly history: StudentHistoryService) {}

  @Get()
  async get(
    @Req() request: AuthenticatedRequest,
    @Query() query: StudentHistoryQueryDto,
  ): Promise<StudentHistoryResponse> {
    return this.history.forStudent(request.user.id, query.periodId);
  }
}
