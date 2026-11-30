import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Observable, isObservable } from 'rxjs';
import { abrirSesionComo, urlApi, usuarioApi } from '../../testing/muestras';
import { autenticadoGuard, invitadoGuard, rolGuard } from './guardas';
import { Rol } from './rol';

describe('guardas', () => {
  let http: HttpTestingController;
  let router: Router;

  const configurar = (tokenGuardado?: string) => {
    localStorage.clear();
    if (tokenGuardado) localStorage.setItem('minimarket.token', tokenGuardado);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  };

  const ejecutar = (guarda: CanActivateFn, url = '/ventas') =>
    TestBed.runInInjectionContext(() =>
      guarda({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );

  const urlDe = (resultado: unknown) => router.serializeUrl(resultado as UrlTree);

  afterEach(() => {
    http?.verify();
    localStorage.clear();
  });

  describe('autenticadoGuard', () => {
    it('deja pasar si ya hay sesión', () => {
      configurar();
      abrirSesionComo(Rol.VENTAS);
      expect(ejecutar(autenticadoGuard)).toBe(true);
    });

    it('sin sesión ni token manda al login recordando a dónde iba', () => {
      configurar();
      let resultado: unknown;
      (ejecutar(autenticadoGuard, '/productos') as Observable<unknown>).subscribe(
        (r) => (resultado = r),
      );
      expect(urlDe(resultado)).toBe('/login?volverA=%2Fproductos');
    });

    it('con un token guardado válido restaura la sesión y deja pasar', () => {
      configurar('jwt-guardado');
      const salida = ejecutar(autenticadoGuard);
      expect(isObservable(salida)).toBe(true);
      let resultado: unknown;
      (salida as Observable<unknown>).subscribe((r) => (resultado = r));
      http.expectOne(urlApi('/auth/yo')).flush(usuarioApi());
      expect(resultado).toBe(true);
    });

    it('con un token guardado vencido manda al login', () => {
      configurar('jwt-vencido');
      let resultado: unknown;
      (ejecutar(autenticadoGuard) as Observable<unknown>).subscribe((r) => (resultado = r));
      http
        .expectOne(urlApi('/auth/yo'))
        .flush({ message: 'expiró' }, { status: 401, statusText: 'Unauthorized' });
      expect(urlDe(resultado)).toContain('/login');
    });
  });

  describe('invitadoGuard', () => {
    it('deja ver el login a quien no tiene sesión', () => {
      configurar();
      expect(ejecutar(invitadoGuard)).toBe(true);
    });

    it('si ya hay sesión, manda al inicio', () => {
      configurar();
      abrirSesionComo(Rol.VENTAS);
      expect(urlDe(ejecutar(invitadoGuard))).toBe('/inicio');
    });
  });

  describe('rolGuard', () => {
    it('deja pasar al rol correcto', () => {
      configurar();
      abrirSesionComo(Rol.INVENTARIO);
      expect(ejecutar(rolGuard(Rol.INVENTARIO))).toBe(true);
    });

    it('manda al inicio a quien no tiene el rol', () => {
      configurar();
      abrirSesionComo(Rol.VENTAS);
      expect(urlDe(ejecutar(rolGuard(Rol.INVENTARIO)))).toBe('/inicio');
    });

    it('el administrador entra a cualquier pantalla', () => {
      configurar();
      abrirSesionComo(Rol.ADMINISTRADOR);
      expect(ejecutar(rolGuard(Rol.VENTAS))).toBe(true);
      expect(ejecutar(rolGuard(Rol.ADMINISTRADOR))).toBe(true);
    });

    it('sin sesión no entra', () => {
      configurar();
      expect(urlDe(ejecutar(rolGuard(Rol.VENTAS)))).toBe('/inicio');
    });
  });
});
