import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards, BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { UsersService } from '../users/users.service';
import { Assignment } from './assignment.entity';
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
  constructor(
    private readonly assignments: AssignmentsService,
    private readonly users: UsersService,
  ) {}

  @Get()
  async list(@Query() query: ListAssignmentsQueryDto): Promise<AssignmentResponse[]> {
    return this.withNames(await this.assignments.list(query));
  }

  @Post()
  async create(@Body() body: CreateAssignmentDto): Promise<AssignmentResponse> {
    const [response] = await this.withNames([await this.assignments.create(body)]);
    return response;
  }

  @Patch(':id')
  async reassign(
    @Param('id', new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException(ID_ASIGNACION_NO_VALIDO) }))
    id: string,
    @Body() body: ReassignAssignmentDto,
  ): Promise<AssignmentResponse> {
    const [response] = await this.withNames([await this.assignments.reassign(id, body)]);
    return response;
  }

  private async withNames(assignments: Assignment[]): Promise<AssignmentResponse[]> {
    const names = await this.users.findNames(assignments.flatMap((a) => [a.studentId, a.teacherId]));
    return assignments.map((assignment) => toAssignmentResponse(assignment, names));
  }
}
