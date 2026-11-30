import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RangoFechasQuery } from '../../common/rango-fechas.js';

/** Parámetros de `GET /api/ventas`. */
export class ListarVentasQuery extends RangoFechasQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limite debe ser un número entero' })
  @Min(1, { message: 'limite debe ser al menos 1' })
  @Max(500, { message: 'limite no puede superar 500' })
  limite?: number;
}
