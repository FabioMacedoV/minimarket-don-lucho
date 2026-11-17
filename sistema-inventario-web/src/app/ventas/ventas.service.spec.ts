import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { listadoVentasApi, urlApi, ventaApi } from '../../testing/muestras';
import { ListadoVentas, Venta } from './venta';
import { VentasService } from './ventas.service';

describe('VentasService', () => {
  let servicio: VentasService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(VentasService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('registrar envía solo producto y cantidad y devuelve la venta registrada', () => {
    const solicitud = { items: [{ productoId: 1, cantidad: 3 }] };
    let venta: Venta | undefined;
    servicio.registrar(solicitud).subscribe((v) => (venta = v));

    const req = http.expectOne(urlApi('/ventas'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(solicitud);
    req.flush(ventaApi({ id: 9, total: '6.00' }));

    expect(venta).toBeInstanceOf(Venta);
    expect(venta?.id).toBe(9);
    expect(venta?.total).toBe('6.00');
  });

  it('registrar propaga el rechazo por stock insuficiente', () => {
    let mensaje = '';
    servicio.registrar({ items: [{ productoId: 1, cantidad: 99 }] }).subscribe({
      error: (e) => (mensaje = e.error.message),
    });
    http
      .expectOne(urlApi('/ventas'))
      .flush(
        { statusCode: 422, message: 'Stock insuficiente para "Agua": disponible 5, solicitado 99' },
        { status: 422, statusText: 'Unprocessable Entity' },
      );
    expect(mensaje).toMatch(/Stock insuficiente/);
  });

  it('obtener pide una venta por id', () => {
    let venta: Venta | undefined;
    servicio.obtener(4).subscribe((v) => (venta = v));
    http.expectOne(urlApi('/ventas/4')).flush(ventaApi({ id: 4 }));
    expect(venta?.id).toBe(4);
    expect(venta?.detalles).toHaveLength(1);
  });

  it('listar sin filtro no envía parámetros y devuelve ventas con resumen', () => {
    let listado: ListadoVentas | undefined;
    servicio.listar().subscribe((l) => (listado = l));
    const req = http.expectOne(urlApi('/ventas'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush(
      listadoVentasApi({
        ventas: [ventaApi({ id: 2 }), ventaApi({ id: 1 })],
        totalVendido: '12.00',
      }),
    );

    expect(listado).toBeInstanceOf(ListadoVentas);
    expect(listado?.ventas.map((v) => v.id)).toEqual([2, 1]);
    expect(listado?.cantidadVentas).toBe(2);
    expect(listado?.totalVendido).toBe('12.00');
  });

  it('listar envía el rango de fechas y el límite', () => {
    servicio.listar({ desde: '2026-10-28', hasta: '2026-10-28', limite: 20 }).subscribe();
    const req = http.expectOne((r) => r.url === urlApi('/ventas'));
    expect(req.request.params.get('desde')).toBe('2026-10-28');
    expect(req.request.params.get('hasta')).toBe('2026-10-28');
    expect(req.request.params.get('limite')).toBe('20');
    req.flush(listadoVentasApi());
  });
});
