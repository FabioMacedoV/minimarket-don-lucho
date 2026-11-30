import { IsString, MaxLength, MinLength } from 'class-validator';
import { CLAVE_LONGITUD_MAXIMA, CLAVE_LONGITUD_MINIMA } from '../usuario.js';

/** Cuerpo de `PATCH /api/usuarios/:id/clave`. */
export class CambiarClaveDto {
  @IsString({ message: 'La contraseña debe ser texto' })
  @MinLength(CLAVE_LONGITUD_MINIMA, {
    message: `La contraseña debe tener al menos ${CLAVE_LONGITUD_MINIMA} caracteres`,
  })
  @MaxLength(CLAVE_LONGITUD_MAXIMA, {
    message: `La contraseña no puede superar ${CLAVE_LONGITUD_MAXIMA} caracteres`,
  })
  clave: string;
}
