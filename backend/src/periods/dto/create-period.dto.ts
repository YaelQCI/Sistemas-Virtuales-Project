import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

export class CreatePeriodDto {
  @IsString({ message: 'El nombre del periodo es obligatorio' })
  @IsNotEmpty({ message: 'El nombre del periodo es obligatorio' })
  @MaxLength(100, { message: 'El nombre del periodo no puede tener más de 100 caracteres' })
  name: string;

  @Matches(FECHA_ISO, { message: 'La fecha de inicio no es válida' })
  startDate: string;

  @Matches(FECHA_ISO, { message: 'La fecha de fin no es válida' })
  endDate: string;
}
