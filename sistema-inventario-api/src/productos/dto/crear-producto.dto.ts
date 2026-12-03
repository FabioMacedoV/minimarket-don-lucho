import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Cuerpo de `POST /api/productos`. El stock no se envía: nace en 0. */
export class CrearProductoDto {
  /**
   * Código de barras del empaque (lo escribe el lector) o un código propio.
   * Si se omite o llega vacío, el sistema genera uno interno según la categoría.
   */
  @IsOptional()
  @Transform(recortar)
  @IsString({ message: 'El código debe ser texto' })
  @MaxLength(30, { message: 'El código no puede superar 30 caracteres' })
  @Matches(/^[A-Za-z0-9._-]*$/, {
    message: 'El código solo admite letras, números, punto, guion y guion bajo',
  })
  codigo?: string;

  @Transform(recortar)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(120, { message: 'El nombre no puede superar 120 caracteres' })
  nombre: string;

  @IsNumber(
    { maxDecimalPlaces: 2 },
    { message: 'El precio debe ser un número con hasta 2 decimales' },
  )
  @Min(0, { message: 'El precio no puede ser negativo' })
  @Max(99999999.99, { message: 'El precio supera el máximo permitido' })
  precio: number;

  @IsOptional()
  @IsInt({ message: 'El stock mínimo debe ser un número entero' })
  @Min(0, { message: 'El stock mínimo no puede ser negativo' })
  stockMinimo?: number;

  @IsOptional()
  @IsInt({ message: 'La categoría debe indicarse con su id numérico' })
  @Min(1, { message: 'La categoría indicada no es válida' })
  idCategoria?: number | null;
}
