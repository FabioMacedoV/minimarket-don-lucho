import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Route, Router, provideRouter } from '@angular/router';
import { abrirSesionComo } from '../testing/muestras';
import { App } from './app';
import { routes } from './app.routes';
import { autenticadoGuard, invitadoGuard } from './auth/guardas';
import { Rol } from './auth/rol';
import { SesionService } from './auth/sesion.service';

/** Busca una ruta por su path, incluso dentro de las rutas hijas. */
function buscarRuta(rutas: Route[], path: string): Route | undefined {
  for (const ruta of rutas) {
    if (ruta.path === path && !ruta.children) return ruta;
    const hija = ruta.children && buscarRuta(ruta.children, path);
    if (hija) return hija;
  }
  return undefined;
}

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  const crear = async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { fixture, raiz: fixture.nativeElement as HTMLElement };
  };
  const enlaces = (raiz: HTMLElement) =>
    Array.from(raiz.querySelectorAll('nav a')).map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('sin sesión muestra solo el nombre del negocio: ni menú ni botón de salir', async () => {
    const { raiz } = await crear();
    expect(raiz.querySelector('header')?.textContent).toContain('Minimarket Don Lucho');
    expect(raiz.querySelector('nav')).toBeNull();
    expect(raiz.querySelector('[data-testid="sesion"]')).toBeNull();
  });

  it.each([
    [Rol.VENTAS, ['Inicio', 'Nueva venta', 'Ventas', 'Productos']],
    [Rol.INVENTARIO, ['Inicio', 'Productos', 'Categorías', 'Inventario']],
    [
      Rol.ADMINISTRADOR,
      ['Inicio', 'Nueva venta', 'Ventas', 'Productos', 'Categorías', 'Inventario', 'Usuarios'],
    ],
  ])('el menú de %s solo muestra sus pantallas', async (rol, esperadas) => {
    abrirSesionComo(rol);
    const { fixture, raiz } = await crear();
    fixture.detectChanges();
    expect(enlaces(raiz).map(([texto]) => texto)).toEqual(esperadas);
  });

  it('los enlaces apuntan a las rutas correctas', async () => {
    abrirSesionComo(Rol.ADMINISTRADOR);
    const { fixture, raiz } = await crear();
    fixture.detectChanges();
    expect(enlaces(raiz)).toEqual([
      ['Inicio', '/inicio'],
      ['Nueva venta', '/ventas/nueva'],
      ['Ventas', '/ventas'],
      ['Productos', '/productos'],
      ['Categorías', '/categorias'],
      ['Inventario', '/inventario'],
      ['Usuarios', '/usuarios'],
    ]);
  });

  it('muestra quién tiene la sesión y su rol', async () => {
    abrirSesionComo(Rol.VENTAS, { nombreCompleto: 'María Pérez' });
    const { fixture, raiz } = await crear();
    fixture.detectChanges();
    const sesion = raiz.querySelector('[data-testid="sesion"]')?.textContent;
    expect(sesion).toContain('María Pérez');
    expect(sesion).toContain('Ventas');
  });

  it('«Cerrar sesión» cierra la sesión y lleva al login', async () => {
    abrirSesionComo(Rol.VENTAS);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const { fixture, raiz } = await crear();
    fixture.detectChanges();

    Array.from(raiz.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Cerrar sesión')!
      .click();
    fixture.detectChanges();

    expect(TestBed.inject(SesionService).autenticado()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
    expect(raiz.querySelector('nav')).toBeNull();
  });

  describe('rutas', () => {
    it('la raíz y las rutas desconocidas llevan al inicio', () => {
      expect(buscarRuta(routes[1].children!, '')?.redirectTo).toBe('inicio');
      expect(routes.find((r) => r.path === '**')?.redirectTo).toBe('inicio');
    });

    it('el login es público solo para quien no tiene sesión', () => {
      expect(routes.find((r) => r.path === 'login')?.canActivate).toEqual([invitadoGuard]);
    });

    it('todo lo demás exige sesión', () => {
      const protegidas = routes.find((r) => r.path === '');
      expect(protegidas?.canActivate).toEqual([autenticadoGuard]);
      expect(protegidas?.children?.length).toBeGreaterThan(0);
    });

    it.each([
      ['inicio', 0],
      ['productos', 0], // el catálogo lo ve cualquier rol; solo la edición se restringe
      ['ventas/nueva', 1],
      ['ventas', 1],
      ['categorias', 1],
      ['inventario', 1],
      ['usuarios', 1],
    ])('la ruta %s tiene %i guarda(s) de rol', (ruta, cantidad) => {
      expect(buscarRuta(routes, ruta)?.canActivate?.length ?? 0).toBe(cantidad);
    });

    it.each([
      ['inicio', 'InicioPagina'],
      ['ventas/nueva', 'NuevaVentaPagina'],
      ['ventas', 'VentasPagina'],
      ['productos', 'ProductosPagina'],
      ['categorias', 'CategoriasPagina'],
      ['inventario', 'InventarioPagina'],
      ['usuarios', 'UsuariosPagina'],
      ['login', 'LoginPagina'],
    ])('la ruta %s carga %s de forma diferida', async (ruta, clase) => {
      const definicion = buscarRuta(routes, ruta)!;
      const componente = await (definicion.loadComponent as () => Promise<{ name: string }>)();
      // El compilador puede anteponer un prefijo al nombre de la clase.
      expect(componente.name).toContain(clase);
    });
  });
});
