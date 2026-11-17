export type TipoMovimiento = 'ENTRADA' | 'SALIDA';

/** Forma JSON que devuelve la API (`fecha` llega como texto ISO). */
export interface MovimientoInventarioApi {
  id: number;
  productoId: number;
  productoCodigo?: string;
  productoNombre?: string;
  tipo: TipoMovimiento;
  cantidad: number;
  fecha: string;
  ventaId: number | null;
}

export class MovimientoInventario {
  constructor(
    readonly id: number,
    readonly productoId: number,
    readonly productoCodigo: string,
    readonly productoNombre: string,
    readonly tipo: TipoMovimiento,
    readonly cantidad: number,
    readonly fecha: Date,
    readonly ventaId: number | null,
  ) {}

  static desdeApi(datos: MovimientoInventarioApi): MovimientoInventario {
    return new MovimientoInventario(
      datos.id,
      datos.productoId,
      datos.productoCodigo ?? '',
      datos.productoNombre ?? '',
      datos.tipo,
      datos.cantidad,
      new Date(datos.fecha),
      datos.ventaId,
    );
  }

  esEntrada(): boolean {
    return this.tipo === 'ENTRADA';
  }

  /** Variación del stock: +cantidad para una entrada, -cantidad para una salida. */
  efectoEnStock(): number {
    return this.esEntrada() ? this.cantidad : -this.cantidad;
  }

  get etiquetaTipo(): string {
    return this.esEntrada() ? 'Entrada' : 'Salida';
  }
}
