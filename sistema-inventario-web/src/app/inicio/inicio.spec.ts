import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  abrirSesionComo,
  listadoVentasApi,
  productoApi,
  urlApi,
  ventaApi,
} from '../../testing/muestras';
import { Rol } from '../auth/rol';
import { hoyEnLima } from '../core/fechas';
import { InicioPagina } from './inicio';

describe('InicioPagina', () => {
  let fixture: ComponentFixture<InicioPagina>;
  let http: HttpTestingController;

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const buscar = (selector: string) =>
    (fixture.nativeElement as HTMLElement).querySelector(selector);

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [InicioPagina],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    abrirSesionComo(Rol.ADMINISTRADOR);
    fixture = TestBed.createComponent(InicioPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const responderStock = (
    cuerpo: object | null,
    opciones?: { status: number; statusText: string },
  ) => http.expectOne(urlApi('/productos/stock-bajo')).flush(cuerpo, opciones);
  const responderVentas = (
    cuerpo: object | null,
    opciones?: { status: number; statusText: string },
  ) => http.expectOne((r) => r.url === urlApi('/ventas')).flush(cuerpo, opciones);

  it('consulta las ventas solo del día de hoy (hora de Lima)', () => {
    const req = http.expectOne((r) => r.url === urlApi('/ventas'));
    expect(req.request.params.get('desde')).toBe(hoyEnLima());
    expect(req.request.params.get('hasta')).toBe(hoyEnLima());
    req.flush(listadoVentasApi());
    responderStock([]);
  });

  it('muestra cuántas ventas hubo hoy y cuánto se vendió', () => {
    responderVentas(
      listadoVentasApi({
        ventas: [ventaApi({ id: 2 }), ventaApi({ id: 1 })],
        totalVendido: '1234.50',
      }),
    );
    responderStock([]);
    fixture.detectChanges();

    expect(buscar('[data-testid="total-hoy"]')?.textContent).toContain('S/ 1,234.50');
    expect(buscar('[data-testid="cantidad-hoy"]')?.textContent).toContain('2 ventas registradas');
  });

  it('usa singular cuando hay una sola venta', () => {
    responderVentas(listadoVentasApi());
    responderStock([]);
    fixture.detectChanges();
    expect(buscar('[data-testid="cantidad-hoy"]')?.textContent).toContain('1 venta registrada');
  });

  it('lista los productos en su stock mínimo', () => {
    responderVentas(listadoVentasApi());
    responderStock([
      productoApi({ id: 1, nombre: 'Agua 500 ml', codigo: 'AGUA', stock: 5, stockMinimo: 5 }),
      productoApi({ id: 2, nombre: 'Arroz', codigo: 'ARR', stock: 0, stockMinimo: 3 }),
    ]);
    fixture.detectChanges();

    const items = fixture.nativeElement.querySelectorAll('[data-testid="lista-stock-bajo"] li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('Agua 500 ml');
    expect(items[0].textContent).toContain('5 / mín. 5');
    expect(items[1].textContent).toContain('0 / mín. 3');
    expect(buscar('[data-testid="sin-alertas"]')).toBeNull();
  });

  it('avisa que todo está en orden cuando no hay alertas', () => {
    responderVentas(listadoVentasApi({ ventas: [], totalVendido: '0.00' }));
    responderStock([]);
    fixture.detectChanges();
    expect(buscar('[data-testid="sin-alertas"]')?.textContent).toContain('Todo en orden');
  });

  it('muestra errores por sección sin romper la otra', () => {
    responderVentas({}, { status: 500, statusText: 'Server Error' });
    responderStock([productoApi({ stock: 1, stockMinimo: 5 })]);
    fixture.detectChanges();

    expect(texto()).toContain('No se pudieron consultar las ventas (error 500)');
    expect(buscar('[data-testid="lista-stock-bajo"]')).not.toBeNull();
  });

  it('indica cuando no hay conexión con la API', () => {
    responderVentas(null, { status: 0, statusText: 'Unknown Error' });
    responderStock(null, { status: 0, statusText: 'Unknown Error' });
    fixture.detectChanges();
    expect(texto()).toContain('No se pudo conectar con el servidor');
  });
});

describe('InicioPagina según el rol', () => {
  let fixture: ComponentFixture<InicioPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;

  const abrirComo = (rol: Rol) => {
    TestBed.configureTestingModule({
      imports: [InicioPagina],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    abrirSesionComo(rol);
    fixture = TestBed.createComponent(InicioPagina);
    fixture.detectChanges();
  };

  afterEach(() => http.verify());

  it('ventas ve sus ventas de hoy y las alertas de stock, sin enlace para reponer', () => {
    abrirComo(Rol.VENTAS);
    http.expectOne((r) => r.url === urlApi('/ventas')).flush(listadoVentasApi());
    http
      .expectOne(urlApi('/productos/stock-bajo'))
      .flush([productoApi({ stock: 1, stockMinimo: 5 })]);
    fixture.detectChanges();

    expect(raiz().querySelector('[data-testid="total-hoy"]')).not.toBeNull();
    expect(raiz().querySelector('[data-testid="lista-stock-bajo"]')).not.toBeNull();
    expect(raiz().querySelector('a[href="/inventario"]')).toBeNull();
  });

  it('inventario no consulta ventas (la API se lo prohíbe) y puede registrar entradas', () => {
    abrirComo(Rol.INVENTARIO);
    http.expectNone((r) => r.url === urlApi('/ventas'));
    http
      .expectOne(urlApi('/productos/stock-bajo'))
      .flush([productoApi({ stock: 1, stockMinimo: 5 })]);
    fixture.detectChanges();

    expect(raiz().textContent).not.toContain('Ventas de hoy');
    expect(raiz().querySelector('a[href="/inventario"]')).not.toBeNull();
  });
});
