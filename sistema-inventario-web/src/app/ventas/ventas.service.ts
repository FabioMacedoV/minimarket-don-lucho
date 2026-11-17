import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { ListadoVentas, ListadoVentasApi, SolicitudVenta, Venta, VentaApi } from './venta';

export interface FiltroVentas {
  /** Día del negocio, AAAA-MM-DD, inclusive. */
  desde?: string;
  /** Día del negocio, AAAA-MM-DD, inclusive. */
  hasta?: string;
  limite?: number;
}

@Injectable({ providedIn: 'root' })
export class VentasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/ventas`;

  /** El backend valida precios y stock y registra venta, detalle y salidas en una transacción. */
  registrar(solicitud: SolicitudVenta): Observable<Venta> {
    return this.http.post<VentaApi>(this.url, solicitud).pipe(map((v) => Venta.desdeApi(v)));
  }

  obtener(id: number): Observable<Venta> {
    return this.http.get<VentaApi>(`${this.url}/${id}`).pipe(map((v) => Venta.desdeApi(v)));
  }

  listar(filtro: FiltroVentas = {}): Observable<ListadoVentas> {
    let params = new HttpParams();
    if (filtro.desde) params = params.set('desde', filtro.desde);
    if (filtro.hasta) params = params.set('hasta', filtro.hasta);
    if (filtro.limite !== undefined) params = params.set('limite', filtro.limite);
    return this.http
      .get<ListadoVentasApi>(this.url, { params })
      .pipe(map((r) => ListadoVentas.desdeApi(r)));
  }
}
