import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { urlApi, usuarioApi } from '../../testing/muestras';
import { Rol } from './rol';
import { SesionService } from './sesion.service';
import { Usuario } from './usuario';

describe('SesionService', () => {
  let http: HttpTestingController;

  /** El servicio lee el token guardado al crearse, así que se crea después de preparar el almacén. */
  const crear = (tokenGuardado?: string) => {
    localStorage.clear();
    if (tokenGuardado) localStorage.setItem('minimarket.token', tokenGuardado);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(SesionService);
  };

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  describe('iniciarSesion', () => {
    it('envía usuario y contraseña, y deja la sesión abierta con su token guardado', () => {
      const sesion = crear();
      let usuario: Usuario | undefined;
      sesion.iniciarSesion('maria', 'clave-secreta').subscribe((u) => (usuario = u));

      const req = http.expectOne(urlApi('/auth/login'));
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ usuario: 'maria', clave: 'clave-secreta' });
      req.flush({ token: 'jwt-123', usuario: usuarioApi({ rol: Rol.INVENTARIO }) });

      expect(usuario).toBeInstanceOf(Usuario);
      expect(sesion.usuario()?.rol).toBe(Rol.INVENTARIO);
      expect(sesion.autenticado()).toBe(true);
      expect(sesion.token).toBe('jwt-123');
      expect(localStorage.getItem('minimarket.token')).toBe('jwt-123');
    });

    it('con credenciales incorrectas no abre sesión y propaga el error', () => {
      const sesion = crear();
      let mensaje = '';
      sesion
        .iniciarSesion('maria', 'mala')
        .subscribe({ error: (e) => (mensaje = e.error.message) });
      http
        .expectOne(urlApi('/auth/login'))
        .flush(
          { statusCode: 401, message: 'Usuario o contraseña incorrectos' },
          { status: 401, statusText: 'Unauthorized' },
        );

      expect(mensaje).toBe('Usuario o contraseña incorrectos');
      expect(sesion.autenticado()).toBe(false);
      expect(sesion.token).toBeNull();
    });
  });

  describe('restaurar', () => {
    it('sin token guardado no consulta a la API', () => {
      const sesion = crear();
      let resultado: Usuario | null | undefined;
      sesion.restaurar().subscribe((u) => (resultado = u));
      expect(resultado).toBeNull();
    });

    it('con un token válido recupera al usuario', () => {
      const sesion = crear('jwt-guardado');
      let resultado: Usuario | null | undefined;
      sesion.restaurar().subscribe((u) => (resultado = u));

      const req = http.expectOne(urlApi('/auth/yo'));
      expect(req.request.method).toBe('GET');
      req.flush(usuarioApi({ nombreUsuario: 'luis', rol: Rol.VENTAS }));

      expect(resultado?.nombreUsuario).toBe('luis');
      expect(sesion.usuario()?.nombreUsuario).toBe('luis');
    });

    it('con un token vencido o inválido limpia todo', () => {
      const sesion = crear('jwt-vencido');
      let resultado: Usuario | null | undefined;
      sesion.restaurar().subscribe((u) => (resultado = u));
      http
        .expectOne(urlApi('/auth/yo'))
        .flush({ message: 'La sesión expiró' }, { status: 401, statusText: 'Unauthorized' });

      expect(resultado).toBeNull();
      expect(sesion.token).toBeNull();
      expect(localStorage.getItem('minimarket.token')).toBeNull();
    });
  });

  it('cerrarSesion borra al usuario y el token guardado', () => {
    const sesion = crear();
    sesion.establecer(Usuario.desdeApi(usuarioApi()), 'jwt-123');
    sesion.cerrarSesion();

    expect(sesion.usuario()).toBeNull();
    expect(sesion.autenticado()).toBe(false);
    expect(sesion.token).toBeNull();
    expect(localStorage.getItem('minimarket.token')).toBeNull();
  });

  describe('puede', () => {
    it('sin sesión no puede nada', () => {
      expect(crear().puede(Rol.VENTAS)).toBe(false);
    });

    it('con sesión, solo lo de su rol; el administrador, todo', () => {
      const sesion = crear();
      sesion.establecer(Usuario.desdeApi(usuarioApi({ rol: Rol.VENTAS })), 't');
      expect(sesion.puede(Rol.VENTAS)).toBe(true);
      expect(sesion.puede(Rol.INVENTARIO)).toBe(false);

      sesion.establecer(Usuario.desdeApi(usuarioApi({ rol: Rol.ADMINISTRADOR })), 't');
      expect(sesion.puede(Rol.INVENTARIO)).toBe(true);
    });
  });
});
