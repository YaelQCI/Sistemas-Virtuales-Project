import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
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
    const names = await this.users.findNames(assignments.map(({ studentId }) => studentId));
    return assignments
      .map(({ studentId }) => ({ studentId, name: names.get(studentId) ?? '' }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  /** Todas las tutorías del alumno en el periodo, las haya registrado quien sea; solo para su docente asignado. */
  async listForStudent(teacherId: string, periodId: string, studentId: string): Promise<TeacherTutoriaResponse[]> {
    const period = await this.periods.findOneBy({ id: periodId });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    if (!(await this.isAssigned(teacherId, periodId, studentId))) {
      throw new ForbiddenException(ALUMNO_NO_ASIGNADO_A_DOCENTE);
    }

    const tutorias = await this.tutorias.find({ where: { periodId, studentId }, order: { contactNumber: 'ASC' } });
    const names = await this.users.findNames(tutorias.map((tutoria) => tutoria.teacherId));
    return tutorias.map((tutoria) => ({
      ...toTutoriaResponse(tutoria),
      teacherName: names.get(tutoria.teacherId) ?? '',
      hasPdf: tutoria.pdfPath !== null,
      canEdit: tutoria.teacherId === teacherId && period.status === PeriodStatus.ABIERTO,
    }));
  }

  private isAssigned(teacherId: string, periodId: string, studentId: string): Promise<boolean> {
    return this.assignments.existsBy({ periodId, studentId, teacherId });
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
    let previous: string | null = null;
    let stored: string | null = null;
    let saved: Tutoria;
    try {
      saved = await this.tutorias.manager.transaction(async (manager) => {
        const tutoria = await this.lockOwnTutoria(manager, teacherId, tutoriaId, TUTORIA_AJENA);
        await this.lockWritePermission(manager, teacherId, tutoria.periodId, tutoria.studentId);

        if (!file) throw new BadRequestException(PDF_NO_ADJUNTADO);
        if (!isPdf(file)) throw new BadRequestException(PDF_NO_VALIDO);

        previous = tutoria.pdfPath;
        stored = await this.pdfStorage.save(tutoria.id, file.buffer);
        // Solo cambia la referencia del PDF: el resto de la tutoría no se reescribe.
        await manager.update(Tutoria, tutoria.id, { pdfPath: stored });
        tutoria.pdfPath = stored;
        return tutoria;
      });
    } catch (error) {
      await this.pdfStorage.remove(stored);
      throw error;
    }
    // Con el cambio ya confirmado, nada referencia el archivo anterior.
    await this.pdfStorage.remove(previous);
    return saved;
  }

  create(teacherId: string, input: CreateTutoriaDto): Promise<Tutoria> {
    const { periodId, studentId, contactNumber } = input;
    return this.writeUniqueContact(async (manager) => {
      await this.lockWritePermission(manager, teacherId, periodId, studentId);

      if (await manager.existsBy(Tutoria, { periodId, studentId, contactNumber })) {
        throw new ConflictException(CONTACTO_YA_REGISTRADO);
      }

      return manager.save(
        manager.create(Tutoria, {
          periodId,
          studentId,
          teacherId,
          contactNumber,
          date: input.date,
          topic: input.topic,
          durationMinutes: input.durationMinutes,
          summary: input.summary,
        }),
      );
    });
  }

  update(teacherId: string, tutoriaId: string, input: UpdateTutoriaDto): Promise<Tutoria> {
    return this.writeUniqueContact(async (manager) => {
      const tutoria = await this.lockOwnTutoria(manager, teacherId, tutoriaId, SOLO_PROPIAS_TUTORIAS);
      await this.lockWritePermission(manager, teacherId, tutoria.periodId, tutoria.studentId);

      if (input.contactNumber !== undefined && input.contactNumber !== tutoria.contactNumber) {
        const contactTaken = await manager.existsBy(Tutoria, {
          periodId: tutoria.periodId,
          studentId: tutoria.studentId,
          contactNumber: input.contactNumber,
        });
        if (contactTaken) throw new ConflictException(CONTACTO_YA_REGISTRADO);
        tutoria.contactNumber = input.contactNumber;
      }
      if (input.date !== undefined) tutoria.date = input.date;
      if (input.topic !== undefined) tutoria.topic = input.topic;
      if (input.durationMinutes !== undefined) tutoria.durationMinutes = input.durationMinutes;
      if (input.summary !== undefined) tutoria.summary = input.summary;

      return manager.save(tutoria);
    });
  }

  /** Transacción de escritura; si dos eligen el mismo contacto, la restricción única decide. */
  private async writeUniqueContact(write: (manager: EntityManager) => Promise<Tutoria>): Promise<Tutoria> {
    try {
      return await this.tutorias.manager.transaction(write);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(CONTACTO_YA_REGISTRADO);
      throw error;
    }
  }

  /** Bloquea la tutoría para que sus escrituras ocurran una tras otra, sobre datos vigentes. */
  private async lockOwnTutoria(
    manager: EntityManager,
    teacherId: string,
    tutoriaId: string,
    notOwnMessage: string,
  ): Promise<Tutoria> {
    const tutoria = await manager.findOne(Tutoria, { where: { id: tutoriaId }, lock: { mode: 'pessimistic_write' } });
    if (!tutoria) throw new NotFoundException(TUTORIA_NO_ENCONTRADA);
    if (tutoria.teacherId !== teacherId) throw new ForbiddenException(notOwnMessage);
    return tutoria;
  }

  /**
   * Exige que el docente siga asignado al alumno y que el periodo esté abierto, y bloquea
   * ambas filas: un cierre o una reasignación simultáneos esperan a que termine la escritura.
   */
  private async lockWritePermission(
    manager: EntityManager,
    teacherId: string,
    periodId: string,
    studentId: string,
  ): Promise<void> {
    const lock = { mode: 'pessimistic_read' } as const;
    const period = await manager.findOne(Period, { where: { id: periodId }, lock });
    if (!period) throw new NotFoundException(PERIODO_NO_ENCONTRADO);
    const assignment = await manager.findOne(Assignment, { where: { periodId, studentId, teacherId }, lock });
    if (!assignment) throw new ForbiddenException(ALUMNO_NO_ASIGNADO_A_DOCENTE);
    if (period.status === PeriodStatus.CERRADO) throw new ConflictException(PERIODO_CERRADO);
  }
}
