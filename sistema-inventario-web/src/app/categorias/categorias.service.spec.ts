import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { categoriaApi, urlApi } from '../../testing/muestras';
import { Categoria } from './categoria';
import { CategoriasService } from './categorias.service';

describe('CategoriasService', () => {
  let servicio: CategoriasService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(CategoriasService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('listar pide las activas y las convierte en objetos Categoria', () => {
    let resultado: Categoria[] = [];
    servicio.listar().subscribe((r) => (resultado = r));
    const req = http.expectOne(urlApi('/categorias'));
    expect(req.request.params.keys()).toEqual([]);
    req.flush([categoriaApi()]);
    expect(resultado[0]).toBeInstanceOf(Categoria);
    expect(resultado[0].esAsignable()).toBe(true);
  });

  it('listar(true) incluye las inactivas', () => {
    servicio.listar(true).subscribe();
    const req = http.expectOne((r) => r.url === urlApi('/categorias'));
    expect(req.request.params.get('incluirInactivas')).toBe('true');
    req.flush([]);
  });

  it('crear, actualizar, desactivar y activar usan la ruta y el método correctos', () => {
    servicio.crear({ nombre: 'Bebidas' }).subscribe();
    let req = http.expectOne(urlApi('/categorias'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ nombre: 'Bebidas' });
    req.flush(categoriaApi());

    servicio.actualizar(1, { nombre: 'Bebidas', descripcion: null }).subscribe();
    req = http.expectOne(urlApi('/categorias/1'));
    expect(req.request.method).toBe('PATCH');
    req.flush(categoriaApi());

    servicio.desactivar(1).subscribe();
    http.expectOne(urlApi('/categorias/1/desactivar')).flush(categoriaApi({ activo: false }));
    servicio.activar(1).subscribe();
    http.expectOne(urlApi('/categorias/1/activar')).flush(categoriaApi());
  });
});
