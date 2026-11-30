import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Assignment } from '../assignments/assignment.entity';
import { PERIODO_CERRADO, PERIODO_NO_ENCONTRADO } from '../assignments/assignments.service';
import { Period } from '../periods/period.entity';
import { PeriodStatus } from '../periods/period-status.enum';
import { CreateTutoriaDto } from './dto/create-tutoria.dto';
import { UpdateTutoriaDto } from './dto/update-tutoria.dto';
import { Tutoria } from './tutoria.entity';
import { TeacherTutoriaResponse, toTutoriaResponse } from './tutoria-response';
import { TutoriaPdfStorage } from './tutoria-pdf-storage.service';
import { isPdf, PDF_NO_ADJUNTADO, PDF_NO_VALIDO, UploadedPdf } from './tutoria-pdf';
import { isUniqueViolation } from '../database/unique-violation';
import { UsersService } from '../users/users.service';

export const ALUMNO_NO_ASIGNADO_A_DOCENTE = 'El alumno no está asignado a este docente en el periodo';
export const CONTACTO_YA_REGISTRADO = 'Ya existe una tutoría con ese contacto para el alumno en este periodo';
export const TUTORIA_NO_ENCONTRADA = 'Tutoría no encontrada';
export const SOLO_PROPIAS_TUTORIAS = 'Solo puede editar sus propias tutorías';
export const TUTORIA_AJENA = 'Solo puede adjuntar PDF a sus propias tutorías';
export const PDF_NO_PERMITIDO = 'No tiene permiso para consultar el PDF de esta tutoría';
export const PDF_NO_DISPONIBLE = 'La tutoría no tiene PDF adjunto';

export interface TeacherStudent {
  studentId: string;
  name: string;
}

@Injectable()
export class TutoriasService {
  constructor(
    @InjectRepository(Tutoria) private readonly tutorias: Repository<Tutoria>,
    @InjectRepository(Period) private readonly periods: Repository<Period>,
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    private readonly pdfStorage: TutoriaPdfStorage,
    private readonly users: UsersService,
  ) {}

  /** Alumnos asignados al docente en el periodo, en orden alfabético. */
  async listStudents(teacherId: string, periodId: string): Promise<TeacherStudent[]> {
    if (!(await this.periods.findOneBy({ id: periodId }))) throw new NotFoundException(PERIODO_NO_ENCONTRADO);

    const assignments = await this.assignments.findBy({ periodId, teacherId });
    const students = await Promise.all(
      assignments.map(async ({ studentId }) => ({ studentId, name: await this.userName(studentId) })),
    );
    return students.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  /** Todas las tutorías del alumno en el periodo, las haya registrado quien sea; solo para su docente asignado. */
  async listForStudent(teacherId: string, periodId: string, studentId: string): Promise<TeacherTutoriaResponse[]> {
    const period = await this.periods.findOneBy({ id: periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    await this.requireAssigned(teacherId, periodId, studentId);

    const tutorias = await this.tutorias.find({ where: { periodId, studentId }, order: { contactNumber: 'ASC' } });
    return Promise.all(
      tutorias.map(async (tutoria) => ({
        ...toTutoriaResponse(tutoria),
        teacherName: await this.userName(tutoria.teacherId),
        hasPdf: tutoria.pdfPath !== null,
        canEdit: tutoria.teacherId === teacherId && period.status === PeriodStatus.ABIERTO,
      })),
    );
  }

  private async requireAssigned(teacherId: string, periodId: string, studentId: string): Promise<void> {
    if (!(await this.isAssigned(teacherId, periodId, studentId))) {
      throw new ForbiddenException(ALUMNO_NO_ASIGNADO_A_DOCENTE);
    }
  }

  private isAssigned(teacherId: string, periodId: string, studentId: string): Promise<boolean> {
    return this.assignments.existsBy({ periodId, studentId, teacherId });
  }

  private async userName(userId: string): Promise<string> {
    return (await this.users.findById(userId))?.name ?? '';
  }

  /**
   * Devuelve el PDF de una tutoría. Solo el docente asignado al alumno en ese
   * periodo y el alumno dueño pueden leerlo; el admin no pasa por aquí (RolesGuard).
   */
  async readPdf(requesterId: string, tutoriaId: string): Promise<Buffer> {
    const tutoria = await this.tutorias.findOneBy({ id: tutoriaId });
    if (!tutoria) throw new NotFoundException(TUTORIA_NO_ENCONTRADA);
    if (
      tutoria.studentId !== requesterId &&
      !(await this.isAssigned(requesterId, tutoria.periodId, tutoria.studentId))
    ) {
      throw new ForbiddenException(PDF_NO_PERMITIDO);
    }
    if (!tutoria.pdfPath) throw new NotFoundException(PDF_NO_DISPONIBLE);

    const content = await this.pdfStorage.read(tutoria.pdfPath);
    if (!content) throw new NotFoundException(PDF_NO_DISPONIBLE);
    return content;
  }

  /** Adjunta (o reemplaza) el PDF de una tutoría propia de un periodo abierto. */
  async attachPdf(teacherId: string, tutoriaId: string, file: UploadedPdf | undefined): Promise<Tutoria> {
    const tutoria = await this.tutorias.findOneBy({ id: tutoriaId });
    if (!tutoria) throw new NotFoundException(TUTORIA_NO_ENCONTRADA);
    if (tutoria.teacherId !== teacherId) throw new ForbiddenException(TUTORIA_AJENA);
    await this.requireAssigned(teacherId, tutoria.periodId, tutoria.studentId);

    const period = await this.periods.findOneBy({ id: tutoria.periodId });
    if (period?.status === PeriodStatus.CERRADO) throw new ConflictException(PERIODO_CERRADO);

    if (!file) throw new BadRequestException(PDF_NO_ADJUNTADO);
    if (!isPdf(file)) throw new BadRequestException(PDF_NO_VALIDO);

    const previous = tutoria.pdfPath;
    tutoria.pdfPath = await this.pdfStorage.save(tutoria.id, file.buffer);
    try {
      const saved = await this.tutorias.save(tutoria);
      await this.pdfStorage.remove(previous);
      return saved;
    } catch (error) {
      await this.pdfStorage.remove(tutoria.pdfPath);
      throw error;
    }
  }

  async create(teacherId: string, input: CreateTutoriaDto): Promise<Tutoria> {
    const period = await this.periods.findOneBy({ id: input.periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    if (period.status === PeriodStatus.CERRADO) throw new ConflictException(PERIODO_CERRADO);

    await this.requireAssigned(teacherId, period.id, input.studentId);

    if (
      await this.tutorias.findOneBy({
        periodId: period.id,
        studentId: input.studentId,
        contactNumber: input.contactNumber,
      })
    ) {
      throw new ConflictException(CONTACTO_YA_REGISTRADO);
    }

    try {
      return await this.tutorias.save(
        this.tutorias.create({
          periodId: period.id,
          studentId: input.studentId,
          teacherId,
          contactNumber: input.contactNumber,
          date: input.date,
          topic: input.topic,
          durationMinutes: input.durationMinutes,
          summary: input.summary,
        }),
      );
    } catch (error) {
      // Dos registros simultáneos del mismo contacto: la restricción única decide.
      if (isUniqueViolation(error)) {
        throw new ConflictException(CONTACTO_YA_REGISTRADO);
      }
      throw error;
    }
  }

  async update(teacherId: string, tutoriaId: string, input: UpdateTutoriaDto): Promise<Tutoria> {
    const tutoria = await this.tutorias.findOneBy({ id: tutoriaId });
    if (!tutoria) throw new NotFoundException(TUTORIA_NO_ENCONTRADA);
    if (tutoria.teacherId !== teacherId) throw new ForbiddenException(SOLO_PROPIAS_TUTORIAS);
    await this.requireAssigned(teacherId, tutoria.periodId, tutoria.studentId);

    const period = await this.periods.findOneBy({ id: tutoria.periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    if (period.status === PeriodStatus.CERRADO) throw new ConflictException(PERIODO_CERRADO);

    if (input.contactNumber !== undefined && input.contactNumber !== tutoria.contactNumber) {
      const otherTutoriaWithSameContact = await this.tutorias.findOneBy({
        periodId: tutoria.periodId,
        studentId: tutoria.studentId,
        contactNumber: input.contactNumber,
      });
      if (otherTutoriaWithSameContact) throw new ConflictException(CONTACTO_YA_REGISTRADO);
      tutoria.contactNumber = input.contactNumber;
    }
    if (input.date !== undefined) tutoria.date = input.date;
    if (input.topic !== undefined) tutoria.topic = input.topic;
    if (input.durationMinutes !== undefined) tutoria.durationMinutes = input.durationMinutes;
    if (input.summary !== undefined) tutoria.summary = input.summary;

    try {
      return await this.tutorias.save(tutoria);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(CONTACTO_YA_REGISTRADO);
      }
      throw error;
    }
  }
}
