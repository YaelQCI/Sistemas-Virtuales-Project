import {
  ArgumentsHost,
  Body,
  Catch,
  Controller,
  ExceptionFilter,
  Get,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  PayloadTooLargeException,
  Req,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { CreateTutoriaDto } from './dto/create-tutoria.dto';
import { UpdateTutoriaDto } from './dto/update-tutoria.dto';
import { MAX_PDF_BYTES, PDF_DEMASIADO_GRANDE, UploadedPdf } from './tutoria-pdf';
import { TutoriaResponse, toTutoriaResponse } from './tutoria-response';
import { TUTORIA_NO_ENCONTRADA, TutoriasService } from './tutorias.service';

/** Traduce el rechazo por tamaño de archivo de multer al mensaje en español de la API. */
@Catch(PayloadTooLargeException)
class PdfTooLargeFilter implements ExceptionFilter {
  catch(_exception: PayloadTooLargeException, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(HttpStatus.PAYLOAD_TOO_LARGE)
      .json({ statusCode: HttpStatus.PAYLOAD_TOO_LARGE, message: PDF_DEMASIADO_GRANDE, error: 'Payload Too Large' });
  }
}

@Controller('tutorias')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DOCENTE)
export class TutoriasController {
  constructor(private readonly tutorias: TutoriasService) {}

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

  /** Descarga el PDF; solo el docente dueño o el alumno dueño de la tutoría (ver TutoriasService.readPdf). */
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
  @UseInterceptors(
    FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: MAX_PDF_BYTES, files: 1 } }),
  )
  @UseFilters(PdfTooLargeFilter)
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
