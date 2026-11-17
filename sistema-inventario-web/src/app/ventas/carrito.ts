import { computed, signal } from '@angular/core';
import { deCentimos, formatearSoles } from '../core/dinero';
import { Producto } from '../productos/producto';
import type { SolicitudVenta } from './venta';

export interface LineaCarrito {
  readonly producto: Producto;
  readonly cantidad: number;
}

/** Se lanza cuando una operación sobre el carrito no cumple las reglas de venta. */
export class CarritoError extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'CarritoError';
  }
}

/**
 * Venta en preparación. Calcula el total preliminar con los precios del catálogo que ve la
 * pantalla; el backend vuelve a comprobar precios y stock al registrar y es quien decide.
 */
export class Carrito {
  private readonly _lineas = signal<readonly LineaCarrito[]>([]);

  readonly lineas = this._lineas.asReadonly();
  readonly estaVacio = computed(() => this._lineas().length === 0);
  readonly cantidadArticulos = computed(() =>
    this._lineas().reduce((suma, l) => suma + l.cantidad, 0),
  );
  readonly totalCentimos = computed(() =>
    this._lineas().reduce((suma, l) => suma + l.cantidad * l.producto.precioCentimos, 0),
  );
  readonly total = computed(() => deCentimos(this.totalCentimos()));
  readonly totalFormateado = computed(() => formatearSoles(this.totalCentimos()));

  /** Suma `cantidad` unidades del producto; si ya estaba, acumula en su misma línea. */
  agregar(producto: Producto, cantidad = 1): void {
    this.validarCantidad(cantidad);
    if (!producto.activo) {
      throw new CarritoError(`El producto "${producto.nombre}" está desactivado`);
    }
    const nueva = this.cantidadDe(producto.id) + cantidad;
    this.validarStock(producto, nueva);
    this.guardarLinea(producto, nueva);
  }

  /** Fija la cantidad de una línea existente. */
  cambiarCantidad(productoId: number, cantidad: number): void {
    const linea = this.buscar(productoId);
    if (!linea) {
      throw new CarritoError('El producto no está en la venta');
    }
    this.validarCantidad(cantidad);
    this.validarStock(linea.producto, cantidad);
    this.guardarLinea(linea.producto, cantidad);
  }

  quitar(productoId: number): void {
    this._lineas.update((lineas) => lineas.filter((l) => l.producto.id !== productoId));
  }

  vaciar(): void {
    this._lineas.set([]);
  }

  cantidadDe(productoId: number): number {
    return this.buscar(productoId)?.cantidad ?? 0;
  }

  /** Reemplaza los productos de las líneas por versiones recién consultadas (stock y precio). */
  sincronizar(productosActuales: readonly Producto[]): void {
    this._lineas.update((lineas) =>
      lineas.map((l) => {
        const actual = productosActuales.find((p) => p.id === l.producto.id);
        return actual ? { producto: actual, cantidad: l.cantidad } : l;
      }),
    );
  }

  /** Cuerpo para `POST /api/ventas`: solo producto y cantidad. */
  aSolicitud(): SolicitudVenta {
    if (this.estaVacio()) {
      throw new CarritoError('La venta debe incluir al menos un producto');
    }
    return {
      items: this._lineas().map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })),
    };
  }

  private buscar(productoId: number): LineaCarrito | undefined {
    return this._lineas().find((l) => l.producto.id === productoId);
  }

  private guardarLinea(producto: Producto, cantidad: number): void {
    this._lineas.update((lineas) =>
      lineas.some((l) => l.producto.id === producto.id)
        ? lineas.map((l) => (l.producto.id === producto.id ? { producto, cantidad } : l))
        : [...lineas, { producto, cantidad }],
    );
  }

  private validarCantidad(cantidad: number): void {
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new CarritoError('La cantidad debe ser un número entero mayor que cero');
    }
  }

  private validarStock(producto: Producto, cantidad: number): void {
    if (!producto.hayStockPara(cantidad)) {
      throw new CarritoError(
        `Stock insuficiente para "${producto.nombre}": disponible ${producto.stock}, solicitado ${cantidad}`,
      );
    }
  }
}
