import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { movimientoApi, productoApi, urlApi } from '../../testing/muestras';
import { InventarioService, ResultadoEntrada } from './inventario.service';
import { MovimientoInventario } from './movimiento-inventario';

describe('InventarioService', () => {
  let servicio: InventarioService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(InventarioService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('registrarEntrada envía producto y cantidad y devuelve movimiento y producto', () => {
    let resultado: ResultadoEntrada | undefined;
    servicio.registrarEntrada({ productoId: 1, cantidad: 12 }).subscribe((r) => (resultado = r));

    const req = http.expectOne(urlApi('/inventario/entradas'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ productoId: 1, cantidad: 12 });
    req.flush({
      movimiento: movimientoApi({ cantidad: 12 }),
      producto: productoApi({ stock: 19 }),
    });

    expect(resultado?.movimiento).toBeInstanceOf(MovimientoInventario);
    expect(resultado?.movimiento.cantidad).toBe(12);
    expect(resultado?.producto.stock).toBe(19);
  });

  it('listarMovimientos sin filtro no envía parámetros', () => {
    let resultado: MovimientoInventario[] = [];
    servicio.listarMovimientos().subscribe((r) => (resultado = r));
    const req = http.expectOne(urlApi('/inventario/movimientos'));
    expect(req.request.params.keys()).toEqual([]);
    req.flush([movimientoApi({ id: 2 }), movimientoApi({ id: 1, tipo: 'SALIDA', ventaId: 5 })]);

    expect(resultado.map((m) => m.id)).toEqual([2, 1]);
    expect(resultado[1].esEntrada()).toBe(false);
  });

  it('listarMovimientos envía todos los filtros indicados', () => {
    servicio
      .listarMovimientos({
        productoId: 3,
        tipo: 'SALIDA',
        desde: '2026-10-01',
        hasta: '2026-10-28',
        limite: 50,
      })
      .subscribe();
    const req = http.expectOne((r) => r.url === urlApi('/inventario/movimientos'));
    expect(req.request.params.get('productoId')).toBe('3');
    expect(req.request.params.get('tipo')).toBe('SALIDA');
    expect(req.request.params.get('desde')).toBe('2026-10-01');
    expect(req.request.params.get('hasta')).toBe('2026-10-28');
    expect(req.request.params.get('limite')).toBe('50');
    req.flush([]);
  });
});
