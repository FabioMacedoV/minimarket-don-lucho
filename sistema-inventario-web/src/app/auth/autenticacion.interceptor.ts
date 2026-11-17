import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { SesionService } from './sesion.service';

/**
 * Añade el token solo a las peticiones a nuestra API (nunca a otros sitios) y, si la API
 * responde 401 (sesión vencida o cuenta desactivada), cierra la sesión y vuelve al login.
 */
export const autenticacionInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  if (!peticion.url.startsWith(environment.apiUrl)) {
    return siguiente(peticion);
  }

  const sesion = inject(SesionService);
  const router = inject(Router);
  const token = sesion.token;
  const conToken = token
    ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : peticion;
  const esDeAutenticacion = peticion.url.startsWith(`${environment.apiUrl}/auth/`);

  return siguiente(conToken).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !esDeAutenticacion) {
        sesion.cerrarSesion();
        void router.navigate(['/login'], { queryParams: { motivo: 'expirada' } });
      }
      return throwError(() => error);
    }),
  );
};
