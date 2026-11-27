import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { AssignmentResponse, toAssignmentResponse } from './assignment-response';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { ListAssignmentsQueryDto } from './dto/list-assignments-query.dto';
import { ReassignAssignmentDto } from './dto/reassign-assignment.dto';

export const ID_ASIGNACION_NO_VALIDO = 'El identificador de la asignación no es válido';

@Controller('assignments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Get()
  async list(@Query() query: ListAssignmentsQueryDto): Promise<AssignmentResponse[]> {
    return (await this.assignments.list(query)).map(toAssignmentResponse);
  }

  @Post()
  async create(@Body() body: CreateAssignmentDto): Promise<AssignmentResponse> {
    return toAssignmentResponse(await this.assignments.create(body));
  }

  @Patch(':id')
  async reassign(
    @Param('id', new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException(ID_ASIGNACION_NO_VALIDO) }))
    id: string,
    @Body() body: ReassignAssignmentDto,
  ): Promise<AssignmentResponse> {
    return toAssignmentResponse(await this.assignments.reassign(id, body));
  }
}
