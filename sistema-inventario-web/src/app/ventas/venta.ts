import { aCentimos, formatearSoles } from '../core/dinero';

export interface DetalleVentaApi {
  /** Ausente en la respuesta de `POST /api/ventas`; presente al consultar la venta. */
  id?: number;
  productoId: number;
  productoCodigo?: string;
  productoNombre?: string;
  cantidad: number;
  precioVendido: string;
  subtotal: string;
}

export interface VentaApi {
  id: number;
  fecha: string;
  total: string;
  cantidadArticulos: number;
  detalles: DetalleVentaApi[];
}

export interface ListadoVentasApi {
  ventas: VentaApi[];
  cantidadVentas: number;
  totalVendido: string;
}

/** Línea de una venta ya registrada; el precio es el que se cobró en ese momento. */
export class DetalleVenta {
  constructor(
    readonly productoId: number,
    readonly productoCodigo: string,
    readonly productoNombre: string,
    readonly cantidad: number,
    readonly precioVendido: string,
    readonly subtotal: string,
  ) {}

  static desdeApi(datos: DetalleVentaApi): DetalleVenta {
    return new DetalleVenta(
      datos.productoId,
      datos.productoCodigo ?? '',
      datos.productoNombre ?? '',
      datos.cantidad,
      datos.precioVendido,
      datos.subtotal,
    );
  }

  get precioVendidoFormateado(): string {
    return formatearSoles(aCentimos(this.precioVendido));
  }

  get subtotalFormateado(): string {
    return formatearSoles(aCentimos(this.subtotal));
  }
}

export class Venta {
  constructor(
    readonly id: number,
    readonly fecha: Date,
    readonly total: string,
    readonly cantidadArticulos: number,
    readonly detalles: readonly DetalleVenta[],
  ) {}

  static desdeApi(datos: VentaApi): Venta {
    return new Venta(
      datos.id,
      new Date(datos.fecha),
      datos.total,
      datos.cantidadArticulos,
      datos.detalles.map((d) => DetalleVenta.desdeApi(d)),
    );
  }

  get totalFormateado(): string {
    return formatearSoles(aCentimos(this.total));
  }
}

export class ListadoVentas {
  constructor(
    readonly ventas: readonly Venta[],
    readonly cantidadVentas: number,
    readonly totalVendido: string,
  ) {}

  static desdeApi(datos: ListadoVentasApi): ListadoVentas {
    return new ListadoVentas(
      datos.ventas.map((v) => Venta.desdeApi(v)),
      datos.cantidadVentas,
      datos.totalVendido,
    );
  }

  get totalVendidoFormateado(): string {
    return formatearSoles(aCentimos(this.totalVendido));
  }
}

/** Lo único que el cliente envía al registrar: producto y cantidad (nunca precio). */
export interface SolicitudVenta {
  items: { productoId: number; cantidad: number }[];
}
