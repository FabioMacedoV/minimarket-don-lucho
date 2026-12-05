import { aCentimos, formatearSoles } from '../core/dinero';

/** Forma JSON que devuelve la API (`precio` llega como texto con dos decimales). */
export interface ProductoApi {
  id: number;
  codigo: string;
  nombre: string;
  precio: string;
  stock: number;
  stockMinimo: number;
  activo: boolean;
  stockBajo: boolean;
  idCategoria: number | null;
  /** Nombre de la categoría, o `null` si no tiene. */
  categoria: string | null;
}

export interface DatosNuevoProducto {
  /** Vacío u omitido: la API genera un código interno según la categoría. */
  codigo?: string;
  nombre: string;
  precio: number;
  stockMinimo?: number;
  idCategoria?: number | null;
}

/** El código y el stock no se editan: el stock cambia solo con movimientos de inventario. */
export interface DatosEdicionProducto {
  nombre?: string;
  precio?: number;
  stockMinimo?: number;
  /** `null` quita la categoría. */
  idCategoria?: number | null;
}

export class Producto {
  constructor(
    readonly id: number,
    readonly codigo: string,
    readonly nombre: string,
    readonly precio: string,
    readonly stock: number,
    readonly stockMinimo: number,
    readonly activo: boolean,
    readonly idCategoria: number | null = null,
    readonly categoria: string | null = null,
  ) {}

  static desdeApi(datos: ProductoApi): Producto {
    return new Producto(
      datos.id,
      datos.codigo,
      datos.nombre,
      datos.precio,
      datos.stock,
      datos.stockMinimo,
      datos.activo,
      datos.idCategoria ?? null,
      datos.categoria ?? null,
    );
  }

  get precioCentimos(): number {
    return aCentimos(this.precio);
  }

  get precioFormateado(): string {
    return formatearSoles(this.precioCentimos);
  }

  /** Alerta de reposición: stock igual o inferior al mínimo. */
  tieneStockBajo(): boolean {
    return this.stock <= this.stockMinimo;
  }

  hayStockPara(cantidad: number): boolean {
    return Number.isInteger(cantidad) && cantidad > 0 && cantidad <= this.stock;
  }

  /** Se puede ofrecer en una venta: está activo y le queda stock. */
  estaDisponibleParaVenta(): boolean {
    return this.activo && this.stock > 0;
  }

  /** "AGUA-500 — Agua 500 ml", para listas desplegables y mensajes. */
  get etiqueta(): string {
    return `${this.codigo} — ${this.nombre}`;
  }
}
