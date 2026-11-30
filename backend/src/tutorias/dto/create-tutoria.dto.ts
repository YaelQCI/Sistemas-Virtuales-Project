import { CONTACT_NUMBERS } from '../tutoria-contacts';
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { DURATION_TOO_LONG, MAX_DURATION_MINUTES } from '../tutoria-duration';

export class CreateTutoriaDto {
  @IsUUID('all', { message: 'El periodo no es válido' })
  periodId: string;

  @IsUUID('all', { message: 'El alumno no es válido' })
  studentId: string;

  @IsIn(CONTACT_NUMBERS, { message: 'El número de contacto debe ser 1, 2 o 3' })
  contactNumber: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha no es válida' })
  @IsDateString({ strict: true }, { message: 'La fecha no es válida' })
  date: string;

  @IsString({ message: 'El tema no es válido' })
  @IsNotEmpty({ message: 'El tema es obligatorio' })
  @MaxLength(200, { message: 'El tema no puede tener más de 200 caracteres' })
  topic: string;

  @IsInt({ message: 'La duración debe ser un número entero de minutos' })
  @Min(1, { message: 'La duración debe ser de al menos 1 minuto' })
  @Max(MAX_DURATION_MINUTES, { message: DURATION_TOO_LONG })
  durationMinutes: number;

  @IsString({ message: 'El resumen no es válido' })
  @IsNotEmpty({ message: 'El resumen es obligatorio' })
  summary: string;
}
