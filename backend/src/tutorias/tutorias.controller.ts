import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { CreateTutoriaDto } from './dto/create-tutoria.dto';
import { ListTeacherStudentsQueryDto } from './dto/list-teacher-students-query.dto';
import { ListTutoriasQueryDto } from './dto/list-tutorias-query.dto';
import { UpdateTutoriaDto } from './dto/update-tutoria.dto';
import { UploadedPdf } from './tutoria-pdf';
import { PdfUploadInterceptor } from './tutoria-pdf-upload.interceptor';
import { TeacherTutoriaResponse, TutoriaResponse, toTutoriaResponse } from './tutoria-response';
import { TeacherStudent, TUTORIA_NO_ENCONTRADA, TutoriasService } from './tutorias.service';

@Controller('tutorias')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DOCENTE)
export class TutoriasController {
  constructor(private readonly tutorias: TutoriasService) {}

  /** Alumnos asignados al docente en el periodo. */
  @Get('students')
  listStudents(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListTeacherStudentsQueryDto,
  ): Promise<TeacherStudent[]> {
    return this.tutorias.listStudents(request.user.id, query.periodId);
  }

  /** Tutorías de un alumno asignado al docente en el periodo. */
  @Get()
  list(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListTutoriasQueryDto,
  ): Promise<TeacherTutoriaResponse[]> {
    return this.tutorias.listForStudent(request.user.id, query.periodId, query.studentId);
  }

  @Post()
  async create(@Req() request: AuthenticatedRequest, @Body() body: CreateTutoriaDto): Promise<TutoriaResponse> {
    return toTutoriaResponse(await this.tutorias.create(request.user.id, body));
  }

  @Patch(':id')
  async update(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(TUTORIA_NO_ENCONTRADA) })) id: string,
    @Body() body: UpdateTutoriaDto,
  ): Promise<TutoriaResponse> {
    return toTutoriaResponse(await this.tutorias.update(request.user.id, id, body));
  }

  /** Descarga el PDF; solo el docente asignado o el alumno dueño de la tutoría (ver TutoriasService.readPdf). */
  @Get(':id/pdf')
  @Roles(UserRole.DOCENTE, UserRole.ALUMNO)
  async downloadPdf(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(TUTORIA_NO_ENCONTRADA) })) id: string,
  ): Promise<StreamableFile> {
    const content = await this.tutorias.readPdf(request.user.id, id);
    return new StreamableFile(content, { type: 'application/pdf' });
  }

  @Post(':id/pdf')
  @UseInterceptors(PdfUploadInterceptor)
  async attachPdf(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe({ exceptionFactory: () => new NotFoundException(TUTORIA_NO_ENCONTRADA) }))
    id: string,
    @UploadedFile() file: UploadedPdf | undefined,
  ): Promise<{ id: string; hasPdf: boolean }> {
    const tutoria = await this.tutorias.attachPdf(request.user.id, id, file);
    return { id: tutoria.id, hasPdf: tutoria.pdfPath !== null };
  }
}
