import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  DESCRIPCION_CATEGORIA_MAXIMO,
  NOMBRE_CATEGORIA_MAXIMO,
} from '../categoria.js';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Cuerpo de `PATCH /api/categorias/:id`. `descripcion: null` la elimina. */
export class ActualizarCategoriaDto {
  @IsOptional()
  @Transform(recortar)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(NOMBRE_CATEGORIA_MAXIMO, {
    message: `El nombre no puede superar ${NOMBRE_CATEGORIA_MAXIMO} caracteres`,
  })
  nombre?: string;

  @IsOptional()
  @Transform(recortar)
  @IsString({ message: 'La descripción debe ser texto' })
  @MaxLength(DESCRIPCION_CATEGORIA_MAXIMO, {
    message: `La descripción no puede superar ${DESCRIPCION_CATEGORIA_MAXIMO} caracteres`,
  })
  descripcion?: string | null;
}
