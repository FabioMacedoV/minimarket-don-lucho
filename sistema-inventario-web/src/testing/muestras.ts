// Datos de ejemplo con la forma exacta que devuelve la API, solo para pruebas.
import { TestBed } from '@angular/core/testing';
import { environment } from '../environments/environment';
import { Rol } from '../app/auth/rol';
import { SesionService } from '../app/auth/sesion.service';
import { Usuario, type UsuarioApi } from '../app/auth/usuario';
import type { MovimientoInventarioApi } from '../app/inventario/movimiento-inventario';
import type { CategoriaApi } from '../app/categorias/categoria';
import type { ResumenVentasApi } from '../app/inicio/resumen-ventas';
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

/** Resumen de 7 días con la forma real de `GET /api/reportes/ventas`. */
export function resumenVentasApi(cambios: Partial<ResumenVentasApi> = {}): ResumenVentasApi {
  return {
    dias: 7,
    desde: '2026-11-24',
    hasta: '2026-11-30',
    hoy: { cantidadVentas: 3, total: '60.00' },
    ayer: { cantidadVentas: 2, total: '50.00' },
    cantidadVentas: 12,
    totalVendido: '300.00',
    ticketPromedio: '25.00',
    porDia: [
      { dia: '2026-11-24', cantidadVentas: 1, total: '20.00' },
      { dia: '2026-11-25', cantidadVentas: 2, total: '40.00' },
      { dia: '2026-11-26', cantidadVentas: 0, total: '0.00' },
      { dia: '2026-11-27', cantidadVentas: 2, total: '50.00' },
      { dia: '2026-11-28', cantidadVentas: 2, total: '80.00' },
      { dia: '2026-11-29', cantidadVentas: 2, total: '50.00' },
      { dia: '2026-11-30', cantidadVentas: 3, total: '60.00' },
    ],
    porHora: [
      { hora: 9, cantidadVentas: 4 },
      { hora: 10, cantidadVentas: 0 },
      { hora: 11, cantidadVentas: 8 },
    ],
    productosMasVendidos: [
      { id: 2, codigo: 'ARR', nombre: 'Arroz Costeño 1 kg', unidades: 9, total: '43.20' },
      { id: 1, codigo: 'AGUA', nombre: 'Agua 625 ml', unidades: 6, total: '9.00' },
    ],
    porCategoria: [
      { categoria: 'Abarrotes', unidades: 9, total: '225.00' },
      { categoria: 'Sin categoría', unidades: 6, total: '75.00' },
    ],
    ...cambios,
  };
}
