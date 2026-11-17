import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { Categoria, CategoriaApi, DatosCategoria } from './categoria';

/** Acceso HTTP al módulo de categorías de la API (`/api/categorias`). */
@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/categorias`;

  /**
   * @param incluirInactivas Si es `true`, también trae las desactivadas.
   * @returns Categorías ordenadas por nombre.
   */
  listar(incluirInactivas = false): Observable<Categoria[]> {
    const params = incluirInactivas ? new HttpParams().set('incluirInactivas', 'true') : undefined;
    return this.http
      .get<CategoriaApi[]>(this.url, { params })
      .pipe(map((lista) => lista.map((c) => Categoria.desdeApi(c))));
  }

  crear(datos: DatosCategoria): Observable<Categoria> {
    return this.http.post<CategoriaApi>(this.url, datos).pipe(map((c) => Categoria.desdeApi(c)));
  }

  actualizar(id: number, datos: DatosCategoria): Observable<Categoria> {
    return this.http
      .patch<CategoriaApi>(`${this.url}/${id}`, datos)
      .pipe(map((c) => Categoria.desdeApi(c)));
  }

  /** Las categorías no se borran: se desactivan. */
  desactivar(id: number): Observable<Categoria> {
    return this.http
      .patch<CategoriaApi>(`${this.url}/${id}/desactivar`, {})
      .pipe(map((c) => Categoria.desdeApi(c)));
  }

  activar(id: number): Observable<Categoria> {
    return this.http
      .patch<CategoriaApi>(`${this.url}/${id}/activar`, {})
      .pipe(map((c) => Categoria.desdeApi(c)));
  }
}
