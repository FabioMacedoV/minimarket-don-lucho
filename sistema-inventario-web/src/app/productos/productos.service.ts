import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { DatosEdicionProducto, DatosNuevoProducto, Producto, ProductoApi } from './producto';

export interface FiltroProductos {
  busqueda?: string;
  incluirInactivos?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/productos`;

  listar(filtro: FiltroProductos = {}): Observable<Producto[]> {
    let params = new HttpParams();
    if (filtro.busqueda) params = params.set('busqueda', filtro.busqueda);
    if (filtro.incluirInactivos) params = params.set('incluirInactivos', 'true');
    return this.http
      .get<ProductoApi[]>(this.url, { params })
      .pipe(map((lista) => lista.map((p) => Producto.desdeApi(p))));
  }

  /** Productos activos con stock igual o inferior al mínimo. */
  listarStockBajo(): Observable<Producto[]> {
    return this.http
      .get<ProductoApi[]>(`${this.url}/stock-bajo`)
      .pipe(map((lista) => lista.map((p) => Producto.desdeApi(p))));
  }

  obtener(id: number): Observable<Producto> {
    return this.http.get<ProductoApi>(`${this.url}/${id}`).pipe(map((p) => Producto.desdeApi(p)));
  }

  crear(datos: DatosNuevoProducto): Observable<Producto> {
    return this.http.post<ProductoApi>(this.url, datos).pipe(map((p) => Producto.desdeApi(p)));
  }

  actualizar(id: number, datos: DatosEdicionProducto): Observable<Producto> {
    return this.http
      .patch<ProductoApi>(`${this.url}/${id}`, datos)
      .pipe(map((p) => Producto.desdeApi(p)));
  }

  /** Los productos no se borran: se desactivan para conservar el historial. */
  desactivar(id: number): Observable<Producto> {
    return this.http
      .patch<ProductoApi>(`${this.url}/${id}/desactivar`, {})
      .pipe(map((p) => Producto.desdeApi(p)));
  }

  activar(id: number): Observable<Producto> {
    return this.http
      .patch<ProductoApi>(`${this.url}/${id}/activar`, {})
      .pipe(map((p) => Producto.desdeApi(p)));
  }
}
