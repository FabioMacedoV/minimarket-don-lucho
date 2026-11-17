import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

/** Parámetros de `GET /api/productos`. */
export class ListarProductosQuery {
  @IsOptional()
  @IsString()
  busqueda?: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  incluirInactivos?: boolean;

  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt({ message: 'La categoría debe ser un id numérico' })
  @Min(1, { message: 'La categoría indicada no es válida' })
  idCategoria?: number;
}
