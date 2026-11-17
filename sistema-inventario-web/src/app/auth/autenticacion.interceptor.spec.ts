import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { urlApi, usuarioApi } from '../../testing/muestras';
import { autenticacionInterceptor } from './autenticacion.interceptor';
import { SesionService } from './sesion.service';
import { Usuario } from './usuario';

describe('autenticacionInterceptor', () => {
  let cliente: HttpClient;
  let http: HttpTestingController;
  let sesion: SesionService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    cliente = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SesionService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  const abrirSesion = () => sesion.establecer(Usuario.desdeApi(usuarioApi()), 'jwt-123');

  it('añade el token a las peticiones a la API', () => {
    abrirSesion();
    cliente.get(urlApi('/productos')).subscribe();
    const req = http.expectOne(urlApi('/productos'));
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-123');
    req.flush([]);
  });

  it('sin sesión no envía cabecera de autorización', () => {
    cliente.get(urlApi('/productos')).subscribe();
    const req = http.expectOne(urlApi('/productos'));
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
  });

  it('nunca envía el token a otros sitios', () => {
    abrirSesion();
    cliente.get('https://otro-sitio.example.com/datos').subscribe();
    const req = http.expectOne('https://otro-sitio.example.com/datos');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('si la API responde 401, cierra la sesión y lleva al login', () => {
    abrirSesion();
    cliente.get(urlApi('/ventas')).subscribe({ error: () => undefined });
    http
      .expectOne(urlApi('/ventas'))
      .flush({ message: 'La sesión expiró' }, { status: 401, statusText: 'Unauthorized' });

    expect(sesion.autenticado()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { motivo: 'expirada' },
    });
  });

  it('un 401 del propio inicio de sesión no cierra nada ni redirige', () => {
    abrirSesion();
    cliente.post(urlApi('/auth/login'), {}).subscribe({ error: () => undefined });
    http
      .expectOne(urlApi('/auth/login'))
      .flush({ message: 'Usuario o contraseña incorrectos' }, { status: 401, statusText: 'x' });

    expect(sesion.autenticado()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('un 403 (sin permiso) no cierra la sesión', () => {
    abrirSesion();
    cliente.get(urlApi('/usuarios')).subscribe({ error: () => undefined });
    http
      .expectOne(urlApi('/usuarios'))
      .flush({ message: 'No tienes permiso' }, { status: 403, statusText: 'Forbidden' });

    expect(sesion.autenticado()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('el error sigue llegando a quien hizo la petición', () => {
    abrirSesion();
    let estado = 0;
    cliente.get(urlApi('/ventas')).subscribe({ error: (e) => (estado = e.status) });
    http.expectOne(urlApi('/ventas')).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(estado).toBe(401);
  });
});
