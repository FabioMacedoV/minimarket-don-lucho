import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { abrirSesionComo, categoriaApi, urlApi } from '../../testing/muestras';
import { Rol } from '../auth/rol';
import { CategoriasPagina } from './categorias';

describe('CategoriasPagina', () => {
  let fixture: ComponentFixture<CategoriasPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const filas = () => Array.from(raiz().querySelectorAll('tbody tr'));
  const boton = (nombre: string) =>
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.trim() === nombre)!;
  const escribir = (id: string, valor: string) => {
    const input = raiz().querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const lista = [
    categoriaApi({ id: 1, nombre: 'Abarrotes', descripcion: 'Arroz, azúcar, aceite' }),
    categoriaApi({ id: 2, nombre: 'Bebidas' }),
  ];
  const responderListado = (datos = lista, incluirInactivas = false) => {
    const req = http.expectOne((r) => r.url === urlApi('/categorias') && r.method === 'GET');
    expect(req.request.params.get('incluirInactivas')).toBe(incluirInactivas ? 'true' : null);
    req.flush(datos);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CategoriasPagina],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    abrirSesionComo(Rol.INVENTARIO);
    fixture = TestBed.createComponent(CategoriasPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('lista las categorías con descripción y estado', () => {
    responderListado();
    expect(filas()).toHaveLength(2);
    expect(filas()[0].textContent).toContain('Arroz, azúcar, aceite');
    expect(filas()[1].textContent).toContain('—');
    expect(filas()[1].textContent).toContain('Activa');
  });

  it('muestra un aviso cuando no hay categorías y el error si la API falla', () => {
    responderListado([]);
    expect(raiz().querySelector('[data-testid="sin-categorias"]')).not.toBeNull();

    raiz().querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === urlApi('/categorias'))
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(texto()).toContain('No se pudieron cargar las categorías (error 500)');
  });

  it('crea una categoría sin descripción vacía y recarga', () => {
    responderListado();
    boton('Nueva categoría').click();
    fixture.detectChanges();
    boton('Guardar').click();
    fixture.detectChanges();
    http.expectNone((r) => r.method === 'POST');
    expect(texto()).toContain('El nombre es obligatorio');

    escribir('nombre', 'Limpieza');
    boton('Guardar').click();
    const req = http.expectOne((r) => r.method === 'POST');
    expect(req.request.body).toEqual({ nombre: 'Limpieza' });
    req.flush(categoriaApi({ id: 3, nombre: 'Limpieza' }));
    fixture.detectChanges();
    expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
      'Categoría "Limpieza" creada',
    );
    responderListado();
  });

  it('al editar, borrar la descripción envía null; muestra errores de la API', () => {
    responderListado();
    boton('Editar').click();
    fixture.detectChanges();
    expect(raiz().querySelector<HTMLInputElement>('#nombre')!.value).toBe('Abarrotes');
    escribir('descripcion', '   ');
    escribir('nombre', 'Bebidas');
    boton('Guardar').click();
    const req = http.expectOne((r) => r.method === 'PATCH');
    expect(req.request.url).toBe(urlApi('/categorias/1'));
    expect(req.request.body).toEqual({ nombre: 'Bebidas', descripcion: null });
    req.flush(
      { message: 'Ya existe la categoría "Bebidas"' },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    fixture.detectChanges();
    expect(raiz().querySelector('[data-testid="error-formulario"]')?.textContent).toContain(
      'Ya existe la categoría "Bebidas"',
    );
  });

  it('desactiva y activa', () => {
    responderListado();
    boton('Desactivar').click();
    const req = http.expectOne((r) => r.method === 'PATCH');
    expect(req.request.url).toBe(urlApi('/categorias/1/desactivar'));
    req.flush(categoriaApi({ id: 1, nombre: 'Abarrotes', activo: false }));
    fixture.detectChanges();
    expect(texto()).toContain('Categoría "Abarrotes" desactivada');
    responderListado([categoriaApi({ id: 1, nombre: 'Abarrotes', activo: false })]);
    expect(filas()[0].textContent).toContain('Desactivada');

    boton('Activar').click();
    http.expectOne(urlApi('/categorias/1/activar')).flush(categoriaApi({ id: 1 }));
    fixture.detectChanges();
    responderListado();
  });
});
