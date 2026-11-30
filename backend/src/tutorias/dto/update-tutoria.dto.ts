import { CONTACT_NUMBERS } from '../tutoria-contacts';
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { DURATION_TOO_LONG, MAX_DURATION_MINUTES } from '../tutoria-duration';

/** Campos editables de una tutoría. El alumno, el periodo y el docente no cambian. */
export class UpdateTutoriaDto {
  @IsOptional()
  @IsIn(CONTACT_NUMBERS, { message: 'El número de contacto debe ser 1, 2 o 3' })
  contactNumber?: number;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha no es válida' })
  @IsDateString({ strict: true }, { message: 'La fecha no es válida' })
  date?: string;

  @IsOptional()
  @IsString({ message: 'El tema no es válido' })
  @IsNotEmpty({ message: 'El tema es obligatorio' })
  @MaxLength(200, { message: 'El tema no puede tener más de 200 caracteres' })
  topic?: string;

  @IsOptional()
  @IsInt({ message: 'La duración debe ser un número entero de minutos' })
  @Min(1, { message: 'La duración debe ser de al menos 1 minuto' })
  @Max(MAX_DURATION_MINUTES, { message: DURATION_TOO_LONG })
  durationMinutes?: number;

  @IsOptional()
  @IsString({ message: 'El resumen no es válido' })
  @IsNotEmpty({ message: 'El resumen es obligatorio' })
  summary?: string;
}
