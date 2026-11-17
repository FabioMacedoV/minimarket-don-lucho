import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { urlApi, usuarioApi } from '../../../testing/muestras';
import { SesionService } from '../sesion.service';
import { LoginPagina } from './login';

describe('LoginPagina', () => {
  let fixture: ComponentFixture<LoginPagina>;
  let http: HttpTestingController;
  let router: Router;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(`#${id}`)!;
  const escribir = (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
  };
  const enviar = () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  const abrir = (parametros: Record<string, string> = {}) => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [LoginPagina],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(parametros) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPagina);
    fixture.detectChanges();
  };

  const responderLogin = () =>
    http.expectOne(urlApi('/auth/login')).flush({ token: 'jwt-123', usuario: usuarioApi() });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('muestra los campos de usuario y contraseña (la contraseña va oculta)', () => {
    abrir();
    expect(campo('usuario')).not.toBeNull();
    expect(campo('clave').type).toBe('password');
    expect(raiz().querySelector('[data-testid="sesion-expirada"]')).toBeNull();
  });

  it('no envía nada si faltan datos y avisa qué falta', () => {
    abrir();
    enviar();
    expect(raiz().textContent).toContain('Ingresa tu usuario');
    expect(raiz().textContent).toContain('Ingresa tu contraseña');
    http.expectNone(urlApi('/auth/login'));
  });

  it('con datos correctos inicia sesión y va al inicio', () => {
    abrir();
    escribir('usuario', 'maria');
    escribir('clave', 'clave-secreta');
    enviar();

    const req = http.expectOne(urlApi('/auth/login'));
    expect(req.request.body).toEqual({ usuario: 'maria', clave: 'clave-secreta' });
    req.flush({ token: 'jwt-123', usuario: usuarioApi() });

    expect(TestBed.inject(SesionService).autenticado()).toBe(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
  });

  it('vuelve a la pantalla a la que iba la persona', () => {
    abrir({ volverA: '/productos' });
    escribir('usuario', 'maria');
    escribir('clave', 'clave-secreta');
    enviar();
    responderLogin();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/productos');
  });

  it.each([
    'https://sitio-malo.example.com',
    '//sitio-malo.example.com',
    'javascript:alert(1)',
    '/login',
  ])('ignora un destino que no sea una ruta interna válida («%s»)', (destino) => {
    abrir({ volverA: destino });
    escribir('usuario', 'maria');
    escribir('clave', 'clave-secreta');
    enviar();
    responderLogin();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio');
  });

  it('con credenciales incorrectas muestra el error, limpia la contraseña y no abre sesión', () => {
    abrir();
    escribir('usuario', 'maria');
    escribir('clave', 'mala');
    enviar();
    http
      .expectOne(urlApi('/auth/login'))
      .flush(
        { statusCode: 401, message: 'Usuario o contraseña incorrectos' },
        { status: 401, statusText: 'Unauthorized' },
      );
    fixture.detectChanges();

    expect(raiz().querySelector('[data-testid="error-login"]')?.textContent).toContain(
      'Usuario o contraseña incorrectos',
    );
    expect(campo('clave').value).toBe('');
    expect(TestBed.inject(SesionService).autenticado()).toBe(false);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('muestra el aviso de bloqueo por demasiados intentos', () => {
    abrir();
    escribir('usuario', 'maria');
    escribir('clave', 'x');
    enviar();
    http
      .expectOne(urlApi('/auth/login'))
      .flush(
        { statusCode: 429, message: 'Demasiados intentos fallidos. Espera unos minutos' },
        { status: 429, statusText: 'Too Many Requests' },
      );
    fixture.detectChanges();
    expect(raiz().textContent).toContain('Demasiados intentos fallidos');
  });

  it('indica cuando no hay conexión con la API', () => {
    abrir();
    escribir('usuario', 'maria');
    escribir('clave', 'x');
    enviar();
    http.expectOne(urlApi('/auth/login')).flush(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();
    expect(raiz().textContent).toContain('No se pudo conectar con el servidor');
  });

  it('avisa cuando se llega porque la sesión expiró', () => {
    abrir({ motivo: 'expirada' });
    expect(raiz().querySelector('[data-testid="sesion-expirada"]')?.textContent).toContain(
      'Tu sesión expiró',
    );
  });
});
