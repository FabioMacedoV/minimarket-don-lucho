import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Una línea pedida. No incluye precio: el backend siempre toma el precio vigente del
 * catálogo (cualquier `precio` enviado por el cliente se descarta).
 */
export class ItemVentaDto {
  @IsInt({ message: 'Cada producto debe indicarse con su id (número entero)' })
  @Min(1, { message: 'Cada producto debe indicarse con su id (número entero)' })
  productoId: number;

  @IsInt({ message: 'La cantidad debe ser un número entero' })
  @Min(1, { message: 'La cantidad debe ser mayor que cero' })
  @Max(100_000, {
    message: 'La cantidad no puede superar 100000 unidades por producto',
  })
  cantidad: number;
}

/** Cuerpo de `POST /api/ventas`: de 1 a 100 líneas. */
export class CrearVentaDto {
  @IsArray({ message: 'items debe ser una lista de productos' })
  @ArrayMinSize(1, { message: 'La venta debe incluir al menos un producto' })
  @ArrayMaxSize(100, {
    message: 'Una venta no puede tener más de 100 productos distintos',
  })
  @ValidateNested({ each: true })
  @Type(() => ItemVentaDto)
  items: ItemVentaDto[];
}
