import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Rol } from './rol';
import { SesionApi, Usuario, UsuarioApi } from './usuario';

const CLAVE_TOKEN = 'minimarket.token';

/** Quién tiene la sesión abierta. El token se conserva para sobrevivir a una recarga. */
@Injectable({ providedIn: 'root' })
export class SesionService {
  private readonly http = inject(HttpClient);
  private readonly enNavegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly url = `${environment.apiUrl}/auth`;

  private readonly _usuario = signal<Usuario | null>(null);
  private _token: string | null = this.leerToken();

  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null);

  get token(): string | null {
    return this._token;
  }

  iniciarSesion(nombreUsuario: string, clave: string): Observable<Usuario> {
    return this.http.post<SesionApi>(`${this.url}/login`, { usuario: nombreUsuario, clave }).pipe(
      map((sesion) => {
        const usuario = Usuario.desdeApi(sesion.usuario);
        this.establecer(usuario, sesion.token);
        return usuario;
      }),
    );
  }

  /** Recupera la sesión guardada (al recargar la página); `null` si no hay o ya no vale. */
  restaurar(): Observable<Usuario | null> {
    if (!this._token) return of(null);
    return this.http.get<UsuarioApi>(`${this.url}/yo`).pipe(
      map((datos) => Usuario.desdeApi(datos)),
      tap((usuario) => this._usuario.set(usuario)),
      catchError(() => {
        this.cerrarSesion();
        return of(null);
      }),
    );
  }

  establecer(usuario: Usuario, token: string): void {
    this._token = token;
    this._usuario.set(usuario);
    this.guardarToken(token);
  }

  cerrarSesion(): void {
    this._token = null;
    this._usuario.set(null);
    this.guardarToken(null);
  }

  /** ¿La persona con sesión puede usar lo que es de estos roles? */
  puede(...roles: Rol[]): boolean {
    return this._usuario()?.puedeAccederA(roles) ?? false;
  }

  private leerToken(): string | null {
    if (!this.enNavegador) return null;
    try {
      return localStorage.getItem(CLAVE_TOKEN);
    } catch {
      return null;
    }
  }

  private guardarToken(token: string | null): void {
    if (!this.enNavegador) return;
    try {
      if (token) localStorage.setItem(CLAVE_TOKEN, token);
      else localStorage.removeItem(CLAVE_TOKEN);
    } catch {
      // Sin almacenamiento (modo privado): la sesión dura hasta recargar.
    }
  }
}
