import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { movimientoApi, productoApi, urlApi } from '../../testing/muestras';
import { InventarioPagina } from './inventario';

describe('InventarioPagina', () => {
  let fixture: ComponentFixture<InventarioPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const filas = () => Array.from(raiz().querySelectorAll('tbody tr'));
  const boton = (nombre: string) =>
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.trim() === nombre)!;
  const campo = <T extends HTMLElement>(id: string) => raiz().querySelector<T>(`#${id}`)!;

  const cambiar = (id: string, valor: string, evento = 'input') => {
    const el = campo<HTMLInputElement | HTMLSelectElement>(id);
    el.value = valor;
    el.dispatchEvent(new Event(evento));
    fixture.detectChanges();
  };

  /** Los <select> con [ngValue] usan valores internos: se elige por posición (0 = placeholder). */
  const elegirIndice = (id: string, indice: number) => {
    const el = campo<HTMLSelectElement>(id);
    el.selectedIndex = indice;
    el.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };

  const agua = productoApi({ id: 1, codigo: 'AGUA', nombre: 'Agua 500 ml', stock: 7 });
  const arroz = productoApi({ id: 2, codigo: 'ARR', nombre: 'Arroz', stock: 20 });

  const responderProductos = (lista = [agua, arroz]) => {
    http.expectOne((r) => r.url === urlApi('/productos')).flush(lista);
    fixture.detectChanges();
  };
  const responderMovimientos = (
    lista: object[] = [],
    verificar?: (p: Record<string, string | null>) => void,
  ) => {
    const req = http.expectOne((r) => r.url === urlApi('/inventario/movimientos'));
    verificar?.({
      productoId: req.request.params.get('productoId'),
      tipo: req.request.params.get('tipo'),
      desde: req.request.params.get('desde'),
      hasta: req.request.params.get('hasta'),
    });
    req.flush(lista);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [InventarioPagina],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InventarioPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  describe('carga inicial', () => {
    it('pide solo los productos activos y ofrece cada uno en la lista', () => {
      const req = http.expectOne((r) => r.url === urlApi('/productos'));
      expect(req.request.params.get('incluirInactivos')).toBeNull();
      req.flush([agua, arroz]);
      responderMovimientos();
      fixture.detectChanges();

      const opciones = Array.from(campo<HTMLSelectElement>('producto').options).map((o) =>
        o.textContent?.trim(),
      );
      expect(opciones).toEqual([
        'Selecciona un producto…',
        'AGUA — Agua 500 ml (stock 7)',
        'ARR — Arroz (stock 20)',
      ]);
    });

    it('muestra el historial con el efecto de cada movimiento en el stock', () => {
      responderProductos();
      responderMovimientos([
        movimientoApi({
          id: 2,
          tipo: 'SALIDA',
          cantidad: 3,
          ventaId: 9,
          fecha: '2026-10-28T15:00:00.000Z',
        }),
        movimientoApi({ id: 1, tipo: 'ENTRADA', cantidad: 12, ventaId: null }),
      ]);

      expect(filas()).toHaveLength(2);
      expect(filas()[0].textContent).toContain('28/10/2026 10:00');
      expect(filas()[0].textContent).toContain('Salida');
      expect(filas()[0].textContent).toContain('-3');
      expect(filas()[0].textContent).toContain('#9');
      expect(filas()[1].textContent).toContain('Entrada');
      expect(filas()[1].textContent).toContain('+12');
      expect(filas()[1].textContent).toContain('—');
    });

    it('avisa cuando no hay movimientos', () => {
      responderProductos();
      responderMovimientos([]);
      expect(raiz().querySelector('[data-testid="sin-movimientos"]')).not.toBeNull();
    });

    it('informa los errores de carga', () => {
      http
        .expectOne((r) => r.url === urlApi('/productos'))
        .flush({}, { status: 500, statusText: 'Server Error' });
      http
        .expectOne((r) => r.url === urlApi('/inventario/movimientos'))
        .flush(null, { status: 0, statusText: 'Unknown Error' });
      fixture.detectChanges();
      expect(texto()).toContain('No se pudieron cargar los productos (error 500)');
      expect(texto()).toContain('No se pudo conectar con el servidor');
    });
  });

  describe('registrar entrada', () => {
    beforeEach(() => {
      responderProductos();
      responderMovimientos();
    });

    it('no envía nada si falta el producto o la cantidad', () => {
      boton('Registrar entrada').click();
      fixture.detectChanges();
      http.expectNone((r) => r.method === 'POST');
      expect(texto()).toContain('Selecciona el producto que recibiste');
      expect(texto()).toContain('Ingresa un número entero mayor que cero');
    });

    it.each(['0', '-4', '2.5'])('rechaza la cantidad %s', (cantidad) => {
      elegirIndice('producto', 1);
      cambiar('cantidad', cantidad);
      boton('Registrar entrada').click();
      http.expectNone((r) => r.method === 'POST');
    });

    it('muestra cuánto quedará el stock antes de confirmar', () => {
      elegirIndice('producto', 1);
      cambiar('cantidad', '12');
      expect(raiz().querySelector('[data-testid="vista-previa"]')?.textContent).toMatch(
        /Stock actual de Agua 500 ml: 7\s*→ quedará en 19/,
      );
    });

    it('registra la entrada, avisa el stock resultante y recarga productos e historial', () => {
      elegirIndice('producto', 1);
      cambiar('cantidad', '12');
      boton('Registrar entrada').click();

      const req = http.expectOne((r) => r.method === 'POST');
      expect(req.request.url).toBe(urlApi('/inventario/entradas'));
      expect(req.request.body).toEqual({ productoId: 1, cantidad: 12 });
      req.flush({
        movimiento: movimientoApi({ cantidad: 12 }),
        producto: { ...agua, stock: 19, stockBajo: false },
      });
      fixture.detectChanges();

      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        'Entrada registrada: AGUA — Agua 500 ml, +12. Stock actual: 19.',
      );
      expect(campo<HTMLInputElement>('cantidad').value).toBe('');
      responderProductos([{ ...agua, stock: 19 }, arroz]);
      responderMovimientos([movimientoApi({ cantidad: 12 })]);
      expect(filas()).toHaveLength(1);
    });

    it('muestra el error de la API y conserva lo escrito', () => {
      elegirIndice('producto', 1);
      cambiar('cantidad', '5');
      boton('Registrar entrada').click();

      http
        .expectOne((r) => r.method === 'POST')
        .flush(
          {
            message: 'El producto "Agua 500 ml" está desactivado; actívalo para registrar entradas',
          },
          { status: 422, statusText: 'Unprocessable Entity' },
        );
      fixture.detectChanges();

      expect(raiz().querySelector('[data-testid="error-entrada"]')?.textContent).toContain(
        'está desactivado',
      );
      expect(campo<HTMLInputElement>('cantidad').value).toBe('5');
    });
  });

  describe('filtros del historial', () => {
    beforeEach(() => {
      responderProductos();
      responderMovimientos();
    });

    it('envía producto, tipo y fechas al consultar', () => {
      cambiar('filtro-producto', '2', 'change');
      cambiar('filtro-tipo', 'SALIDA', 'change');
      cambiar('filtro-desde', '2026-10-01');
      cambiar('filtro-hasta', '2026-10-28');
      boton('Filtrar').click();

      responderMovimientos([], (p) => {
        expect(p).toEqual({
          productoId: '2',
          tipo: 'SALIDA',
          desde: '2026-10-01',
          hasta: '2026-10-28',
        });
      });
    });

    it('sin filtros no envía parámetros, y limpiar los quita', () => {
      cambiar('filtro-tipo', 'ENTRADA', 'change');
      boton('Filtrar').click();
      responderMovimientos([], (p) => expect(p['tipo']).toBe('ENTRADA'));

      boton('Limpiar filtros').click();
      responderMovimientos([], (p) =>
        expect(p).toEqual({ productoId: null, tipo: null, desde: null, hasta: null }),
      );
    });

    it('muestra el error de la API (por ejemplo un rango de fechas invertido)', () => {
      cambiar('filtro-desde', '2026-10-30');
      cambiar('filtro-hasta', '2026-10-01');
      boton('Filtrar').click();
      http
        .expectOne((r) => r.url === urlApi('/inventario/movimientos'))
        .flush(
          { message: 'La fecha "desde" no puede ser posterior a "hasta"' },
          { status: 422, statusText: 'Unprocessable Entity' },
        );
      fixture.detectChanges();
      expect(texto()).toContain('no puede ser posterior');
    });
  });
});
