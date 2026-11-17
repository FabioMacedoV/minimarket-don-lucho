import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { productoApi, urlApi } from '../../testing/muestras';
import { Producto } from './producto';
import { ProductosService } from './productos.service';

describe('ProductosService', () => {
  let servicio: ProductosService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(ProductosService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('listar pide los productos activos y los convierte en objetos Producto', () => {
    let resultado: Producto[] = [];
    servicio.listar().subscribe((r) => (resultado = r));

    const req = http.expectOne(urlApi('/productos'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([]);
    req.flush([productoApi({ id: 1 }), productoApi({ id: 2, codigo: 'ARR' })]);

    expect(resultado.map((p) => p.id)).toEqual([1, 2]);
    expect(resultado[0]).toBeInstanceOf(Producto);
  });

  it('listar envía búsqueda e incluirInactivos solo cuando se piden', () => {
    servicio.listar({ busqueda: 'agua', incluirInactivos: true }).subscribe();
    const req = http.expectOne((r) => r.url === urlApi('/productos'));
    expect(req.request.params.get('busqueda')).toBe('agua');
    expect(req.request.params.get('incluirInactivos')).toBe('true');
    req.flush([]);
  });

  it('listarStockBajo usa la ruta /stock-bajo', () => {
    let resultado: Producto[] = [];
    servicio.listarStockBajo().subscribe((r) => (resultado = r));
    const req = http.expectOne(urlApi('/productos/stock-bajo'));
    expect(req.request.method).toBe('GET');
    req.flush([productoApi({ stock: 2, stockMinimo: 5 })]);
    expect(resultado[0].tieneStockBajo()).toBe(true);
  });

  it('obtener pide un producto por id', () => {
    let resultado: Producto | undefined;
    servicio.obtener(7).subscribe((r) => (resultado = r));
    http.expectOne(urlApi('/productos/7')).flush(productoApi({ id: 7 }));
    expect(resultado?.id).toBe(7);
  });

  it('crear envía los datos con POST', () => {
    const datos = { codigo: 'AGUA', nombre: 'Agua', precio: 2, stockMinimo: 5 };
    let resultado: Producto | undefined;
    servicio.crear(datos).subscribe((r) => (resultado = r));

    const req = http.expectOne(urlApi('/productos'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(datos);
    req.flush(productoApi());
    expect(resultado).toBeInstanceOf(Producto);
  });

  it('actualizar envía solo los campos editables con PATCH', () => {
    servicio.actualizar(3, { nombre: 'Agua mineral', precio: 2.5 }).subscribe();
    const req = http.expectOne(urlApi('/productos/3'));
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ nombre: 'Agua mineral', precio: 2.5 });
    req.flush(productoApi());
  });

  it('desactivar y activar usan sus rutas con PATCH', () => {
    let desactivado: Producto | undefined;
    servicio.desactivar(3).subscribe((r) => (desactivado = r));
    const a = http.expectOne(urlApi('/productos/3/desactivar'));
    expect(a.request.method).toBe('PATCH');
    a.flush(productoApi({ id: 3, activo: false }));
    expect(desactivado?.activo).toBe(false);

    servicio.activar(3).subscribe();
    const b = http.expectOne(urlApi('/productos/3/activar'));
    expect(b.request.method).toBe('PATCH');
    b.flush(productoApi({ id: 3 }));
  });

  it('propaga los errores de la API', () => {
    let status = 0;
    servicio.crear({ codigo: 'X', nombre: 'X', precio: 1 }).subscribe({
      error: (e) => (status = e.status),
    });
    http
      .expectOne(urlApi('/productos'))
      .flush(
        { message: 'Ya existe un producto con el código "X"' },
        { status: 422, statusText: 'Unprocessable' },
      );
    expect(status).toBe(422);
  });
});
