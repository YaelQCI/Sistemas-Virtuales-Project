import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshDto {
  @IsString({ message: 'El token de renovación es obligatorio' })
  @IsNotEmpty({ message: 'El token de renovación es obligatorio' })
  refreshToken: string;
}
