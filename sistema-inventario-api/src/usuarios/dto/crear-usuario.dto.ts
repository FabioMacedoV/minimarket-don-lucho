import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ROLES, type Rol } from '../rol.js';
import { CLAVE_LONGITUD_MAXIMA, CLAVE_LONGITUD_MINIMA } from '../usuario.js';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Cuerpo de `POST /api/usuarios`. */
export class CrearUsuarioDto {
  @Transform(recortar)
  @IsString({ message: 'El nombre de usuario debe ser texto' })
  @IsNotEmpty({ message: 'El nombre de usuario es obligatorio' })
  @MaxLength(30, {
    message: 'El nombre de usuario no puede superar 30 caracteres',
  })
  nombreUsuario: string;

  @Transform(recortar)
  @IsString({ message: 'El nombre completo debe ser texto' })
  @IsNotEmpty({ message: 'El nombre completo es obligatorio' })
  @MaxLength(120, {
    message: 'El nombre completo no puede superar 120 caracteres',
  })
  nombreCompleto: string;

  @IsIn(ROLES, { message: `El rol debe ser uno de: ${ROLES.join(', ')}` })
  rol: Rol;

  @IsString({ message: 'La contraseña debe ser texto' })
  @MinLength(CLAVE_LONGITUD_MINIMA, {
    message: `La contraseña debe tener al menos ${CLAVE_LONGITUD_MINIMA} caracteres`,
  })
  @MaxLength(CLAVE_LONGITUD_MAXIMA, {
    message: `La contraseña no puede superar ${CLAVE_LONGITUD_MAXIMA} caracteres`,
  })
  clave: string;
}
