import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { Producto, ProductoApi } from '../productos/producto';
import {
  MovimientoInventario,
  MovimientoInventarioApi,
  TipoMovimiento,
} from './movimiento-inventario';

export interface SolicitudEntrada {
  productoId: number;
  cantidad: number;
}

export interface ResultadoEntrada {
  movimiento: MovimientoInventario;
  producto: Producto;
}

export interface FiltroMovimientos {
  productoId?: number;
  tipo?: TipoMovimiento;
  /** Día del negocio, AAAA-MM-DD, inclusive. */
  desde?: string;
  /** Día del negocio, AAAA-MM-DD, inclusive. */
  hasta?: string;
  limite?: number;
}

@Injectable({ providedIn: 'root' })
export class InventarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/inventario`;

  /** La carga inicial de un producto también es una entrada (entrada de apertura). */
  registrarEntrada(solicitud: SolicitudEntrada): Observable<ResultadoEntrada> {
    return this.http
      .post<{ movimiento: MovimientoInventarioApi; producto: ProductoApi }>(
        `${this.url}/entradas`,
        solicitud,
      )
      .pipe(
        map((r) => ({
          movimiento: MovimientoInventario.desdeApi(r.movimiento),
          producto: Producto.desdeApi(r.producto),
        })),
      );
  }

  listarMovimientos(filtro: FiltroMovimientos = {}): Observable<MovimientoInventario[]> {
    let params = new HttpParams();
    if (filtro.productoId !== undefined) params = params.set('productoId', filtro.productoId);
    if (filtro.tipo) params = params.set('tipo', filtro.tipo);
    if (filtro.desde) params = params.set('desde', filtro.desde);
    if (filtro.hasta) params = params.set('hasta', filtro.hasta);
    if (filtro.limite !== undefined) params = params.set('limite', filtro.limite);
    return this.http
      .get<MovimientoInventarioApi[]>(`${this.url}/movimientos`, { params })
      .pipe(map((lista) => lista.map((m) => MovimientoInventario.desdeApi(m))));
  }
}
