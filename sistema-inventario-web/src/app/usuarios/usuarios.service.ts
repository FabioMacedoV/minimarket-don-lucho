import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { DatosNuevoUsuario, Usuario, UsuarioApi } from '../auth/usuario';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  listar(): Observable<Usuario[]> {
    return this.http
      .get<UsuarioApi[]>(this.url)
      .pipe(map((lista) => lista.map((u) => Usuario.desdeApi(u))));
  }

  crear(datos: DatosNuevoUsuario): Observable<Usuario> {
    return this.http.post<UsuarioApi>(this.url, datos).pipe(map((u) => Usuario.desdeApi(u)));
  }

  desactivar(id: number): Observable<Usuario> {
    return this.http
      .patch<UsuarioApi>(`${this.url}/${id}/desactivar`, {})
      .pipe(map((u) => Usuario.desdeApi(u)));
  }

  activar(id: number): Observable<Usuario> {
    return this.http
      .patch<UsuarioApi>(`${this.url}/${id}/activar`, {})
      .pipe(map((u) => Usuario.desdeApi(u)));
  }

  restablecerClave(id: number, clave: string): Observable<Usuario> {
    return this.http
      .patch<UsuarioApi>(`${this.url}/${id}/clave`, { clave })
      .pipe(map((u) => Usuario.desdeApi(u)));
  }
}
