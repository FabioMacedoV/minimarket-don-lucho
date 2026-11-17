import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Rol } from './rol';
import { SesionService } from './sesion.service';

/** Exige sesión; si hay un token guardado, lo comprueba con la API antes de decidir. */
export const autenticadoGuard: CanActivateFn = (_ruta, estado) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  if (sesion.usuario()) return true;
  return sesion
    .restaurar()
    .pipe(
      map(
        (usuario) =>
          usuario !== null ||
          router.createUrlTree(['/login'], { queryParams: { volverA: estado.url } }),
      ),
    );
};

/** El login no tiene sentido si ya hay sesión. */
export const invitadoGuard: CanActivateFn = () => {
  const sesion = inject(SesionService);
  return sesion.usuario() ? inject(Router).createUrlTree(['/inicio']) : true;
};

/** Solo estos roles (y el administrador) entran a la pantalla. */
export const rolGuard =
  (...roles: Rol[]): CanActivateFn =>
  () => {
    const permitido = inject(SesionService).puede(...roles);
    return permitido || inject(Router).createUrlTree(['/inicio']);
  };
