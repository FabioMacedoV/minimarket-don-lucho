// Datos de ejemplo con la forma exacta que devuelve la API, solo para pruebas.
import { TestBed } from '@angular/core/testing';
import { environment } from '../environments/environment';
import { Rol } from '../app/auth/rol';
import { SesionService } from '../app/auth/sesion.service';
import { Usuario, type UsuarioApi } from '../app/auth/usuario';
import type { MovimientoInventarioApi } from '../app/inventario/movimiento-inventario';
import type { CategoriaApi } from '../app/categorias/categoria';
import type { ProductoApi } from '../app/productos/producto';
import type { ListadoVentasApi, VentaApi } from '../app/ventas/venta';

export const urlApi = (ruta: string) => `${environment.apiUrl}${ruta}`;

export function productoApi(cambios: Partial<ProductoApi> = {}): ProductoApi {
  const base = {
    id: 1,
    codigo: 'AGUA',
    nombre: 'Agua 500 ml',
    precio: '2.00',
    stock: 10,
    stockMinimo: 5,
    activo: true,
    idCategoria: null,
    categoria: null,
    ...cambios,
  };
  return { ...base, stockBajo: cambios.stockBajo ?? base.stock <= base.stockMinimo };
}

export function categoriaApi(cambios: Partial<CategoriaApi> = {}): CategoriaApi {
  return { id: 1, nombre: 'Bebidas', descripcion: null, activo: true, ...cambios };
}

export function movimientoApi(
  cambios: Partial<MovimientoInventarioApi> = {},
): MovimientoInventarioApi {
  return {
    id: 1,
    productoId: 1,
    productoCodigo: 'AGUA',
    productoNombre: 'Agua 500 ml',
    tipo: 'ENTRADA',
    cantidad: 12,
    fecha: '2026-10-28T15:00:00.000Z',
    ventaId: null,
    ...cambios,
  };
}

export function ventaApi(cambios: Partial<VentaApi> = {}): VentaApi {
  return {
    id: 1,
    fecha: '2026-10-28T15:00:00.000Z',
    total: '6.00',
    cantidadArticulos: 3,
    detalles: [
      {
        id: 1,
        productoId: 1,
        productoCodigo: 'AGUA',
        productoNombre: 'Agua 500 ml',
        cantidad: 3,
        precioVendido: '2.00',
        subtotal: '6.00',
      },
    ],
    ...cambios,
  };
}

export function listadoVentasApi(cambios: Partial<ListadoVentasApi> = {}): ListadoVentasApi {
  const ventas = cambios.ventas ?? [ventaApi()];
  return {
    ventas,
    cantidadVentas: ventas.length,
    totalVendido: '6.00',
    ...cambios,
  };
}

export function usuarioApi(cambios: Partial<UsuarioApi> = {}): UsuarioApi {
  return {
    id: 1,
    nombreUsuario: 'maria',
    nombreCompleto: 'María Pérez',
    rol: Rol.VENTAS,
    activo: true,
    creadoEn: '2026-11-01T15:00:00.000Z',
    ...cambios,
  };
}

/** Deja abierta la sesión de alguien con ese rol; llamar antes de crear el componente. */
export function abrirSesionComo(rol: Rol, cambios: Partial<UsuarioApi> = {}): void {
  TestBed.inject(SesionService).establecer(
    Usuario.desdeApi(usuarioApi({ rol, ...cambios })),
    'token-de-prueba',
  );
}
