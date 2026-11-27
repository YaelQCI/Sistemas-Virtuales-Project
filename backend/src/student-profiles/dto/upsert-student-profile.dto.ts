import { IsInt, IsNotEmpty, IsString, Max, MaxLength, Min } from 'class-validator';

export class UpsertStudentProfileDto {
  @IsString({ message: 'La matrícula es obligatoria' })
  @IsNotEmpty({ message: 'La matrícula es obligatoria' })
  @MaxLength(20, { message: 'La matrícula no puede tener más de 20 caracteres' })
  matricula: string;

  @IsString({ message: 'La carrera es obligatoria' })
  @IsNotEmpty({ message: 'La carrera es obligatoria' })
  @MaxLength(150, { message: 'La carrera no puede tener más de 150 caracteres' })
  carrera: string;

  @IsInt({ message: 'El semestre debe ser un número entero' })
  @Min(1, { message: 'El semestre debe estar entre 1 y 12' })
  @Max(12, { message: 'El semestre debe estar entre 1 y 12' })
  semestre: number;
}
