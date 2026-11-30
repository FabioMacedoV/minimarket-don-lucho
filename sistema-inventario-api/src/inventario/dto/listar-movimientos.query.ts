import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { RangoFechasQuery } from '../../common/rango-fechas.js';
import {
  TIPOS_MOVIMIENTO,
  type TipoMovimiento,
} from '../movimiento-inventario.js';

/** Parámetros de `GET /api/inventario/movimientos`. */
export class ListarMovimientosQuery extends RangoFechasQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'productoId debe ser un número entero' })
  @Min(1, { message: 'productoId debe ser un número entero positivo' })
  productoId?: number;

  @IsOptional()
  @IsIn(TIPOS_MOVIMIENTO, { message: 'tipo debe ser ENTRADA o SALIDA' })
  tipo?: TipoMovimiento;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limite debe ser un número entero' })
  @Min(1, { message: 'limite debe ser al menos 1' })
  @Max(500, { message: 'limite no puede superar 500' })
  limite?: number;
}
