import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { AssignmentResponse, toAssignmentResponse } from './assignment-response';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';

@Controller('assignments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Post()
  async create(@Body() body: CreateAssignmentDto): Promise<AssignmentResponse> {
    return toAssignmentResponse(await this.assignments.create(body));
  }
}
