import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Cuerpo de `POST /api/auth/login`. */
export class LoginDto {
  @IsString({ message: 'El usuario debe ser texto' })
  @IsNotEmpty({ message: 'El usuario es obligatorio' })
  @MaxLength(30, { message: 'El usuario no puede superar 30 caracteres' })
  usuario: string;

  @IsString({ message: 'La contraseña debe ser texto' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  @MaxLength(128, { message: 'La contraseña no puede superar 128 caracteres' })
  clave: string;
}
