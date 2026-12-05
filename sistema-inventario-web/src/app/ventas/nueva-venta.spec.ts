import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { productoApi, urlApi, ventaApi } from '../../testing/muestras';
import { NuevaVentaPagina } from './nueva-venta';

describe('NuevaVentaPagina', () => {
  let fixture: ComponentFixture<NuevaVentaPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const porTestId = (id: string) => raiz().querySelector(`[data-testid="${id}"]`);
  const botonAgregar = (nombre: string) =>
    raiz().querySelector<HTMLButtonElement>(`button[aria-label="Agregar ${nombre}"]`)!;
  const botonQuitar = (nombre: string) =>
    raiz().querySelector<HTMLButtonElement>(`button[aria-label="Quitar ${nombre}"]`)!;
  const botonRegistrar = () =>
    // Mientras se envía, el botón cambia su texto a «Registrando…».
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.includes('Registr'))!;
  const inputCantidad = (nombre: string) =>
    raiz().querySelector<HTMLInputElement>(`input[aria-label="Cantidad de ${nombre}"]`)!;
  const filasCarrito = () => Array.from(raiz().querySelectorAll('tbody tr'));

  const agua = productoApi({
    id: 1,
    codigo: 'AGUA',
    nombre: 'Agua 500 ml',
    precio: '2.00',
    stock: 10,
  });
  const arroz = productoApi({
    id: 2,
    codigo: 'ARR',
    nombre: 'Arroz costeño',
    precio: '4.50',
    stock: 5,
  });
  const agotado = productoApi({ id: 3, codigo: 'SAL', nombre: 'Sal', precio: '1.00', stock: 0 });
  const viejo = productoApi({ id: 4, codigo: 'OLD', nombre: 'Viejo', stock: 8, activo: false });

  const responderCatalogo = (lista = [agua, arroz, agotado, viejo]) => {
    http.expectOne((r) => r.url === urlApi('/productos')).flush(lista);
    fixture.detectChanges();
  };

  const cambiarCantidad = (nombre: string, valor: string) => {
    const input = inputCantidad(nombre);
    input.value = valor;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NuevaVentaPagina],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NuevaVentaPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  describe('lector de código de barras (modo caja)', () => {
    const escanear = (codigo: string) => {
      const buscador = raiz().querySelector<HTMLInputElement>('#busqueda')!;
      buscador.value = codigo;
      buscador.dispatchEvent(new Event('input'));
      buscador.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
      fixture.detectChanges();
    };

    it('escanear el código agrega el producto y escanearlo otra vez suma una unidad', () => {
      responderCatalogo();
      escanear('AGUA');
      expect(filasCarrito()).toHaveLength(1);
      expect(porTestId('agregado')?.textContent).toContain('Agua 500 ml');
      expect(raiz().querySelector<HTMLInputElement>('#busqueda')!.value).toBe('');
      escanear('agua');
      expect(inputCantidad('Agua 500 ml').value).toBe('2');
    });

    it('un código desconocido avisa y no agrega nada', () => {
      responderCatalogo();
      escanear('7750182001397');
      expect(filasCarrito()).toHaveLength(0);
      expect(texto()).toContain('No hay un producto disponible con el código «7750182001397»');
    });

    it('un producto sin stock no entra al carrito aunque se escanee', () => {
      responderCatalogo();
      escanear('SAL');
      expect(filasCarrito()).toHaveLength(0);
      expect(porTestId('agregado')).toBeNull();
    });

    it('escribiendo, Enter agrega solo si queda un único resultado', () => {
      responderCatalogo();
      escanear('a'); // coincide con Agua y Arroz
      expect(filasCarrito()).toHaveLength(0);
      expect(texto()).toContain('Hay varios productos que coinciden');
      escanear('costeño');
      expect(filasCarrito()).toHaveLength(1);
    });
  });

  describe('búsqueda de productos', () => {
    it('ofrece solo productos activos y con stock', () => {
      responderCatalogo();
      expect(botonAgregar('Agua 500 ml')).not.toBeNull();
      expect(botonAgregar('Arroz costeño')).not.toBeNull();
      expect(texto()).not.toContain('Sal');
      expect(texto()).not.toContain('Viejo');
    });

    it('filtra por código o nombre mientras se escribe', () => {
      responderCatalogo();
      const buscador = raiz().querySelector<HTMLInputElement>('#busqueda')!;
      buscador.value = 'arroz';
      buscador.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(botonAgregar('Arroz costeño')).not.toBeNull();
      expect(botonAgregar('Agua 500 ml')).toBeNull();

      buscador.value = 'zzz';
      buscador.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(porTestId('sin-resultados')).not.toBeNull();
    });

    it('informa si la API falla', () => {
      http
        .expectOne((r) => r.url === urlApi('/productos'))
        .flush({}, { status: 500, statusText: 'Server Error' });
      fixture.detectChanges();
      expect(texto()).toContain('No se pudieron cargar los productos (error 500)');
    });
  });

  describe('carrito y total preliminar', () => {
    beforeEach(() => responderCatalogo());

    it('empieza vacío, con el botón de registrar deshabilitado', () => {
      expect(porTestId('carrito-vacio')).not.toBeNull();
      expect(botonRegistrar().disabled).toBe(true);
    });

    it('ejemplo del documento: 3 botellas a S/ 2.00 dan un total preliminar de S/ 6.00', () => {
      botonAgregar('Agua 500 ml').click();
      fixture.detectChanges();
      cambiarCantidad('Agua 500 ml', '3');

      expect(filasCarrito()).toHaveLength(1);
      expect(filasCarrito()[0].textContent).toContain('S/ 6.00');
      expect(porTestId('total')?.textContent).toContain('S/ 6.00');
      expect(botonRegistrar().disabled).toBe(false);
    });

    it('agregar el mismo producto otra vez suma la cantidad en su línea', () => {
      botonAgregar('Agua 500 ml').click();
      botonAgregar('Agua 500 ml').click();
      fixture.detectChanges();
      expect(filasCarrito()).toHaveLength(1);
      expect(inputCantidad('Agua 500 ml').value).toBe('2');
      expect(porTestId('total')?.textContent).toContain('S/ 4.00');
    });

    it('suma varios productos y quitar uno recalcula el total', () => {
      botonAgregar('Agua 500 ml').click();
      botonAgregar('Arroz costeño').click();
      fixture.detectChanges();
      expect(porTestId('total')?.textContent).toContain('S/ 6.50');

      botonQuitar('Agua 500 ml').click();
      fixture.detectChanges();
      expect(filasCarrito()).toHaveLength(1);
      expect(porTestId('total')?.textContent).toContain('S/ 4.50');
    });

    it('no deja superar el stock: muestra el motivo y conserva la cantidad anterior', () => {
      botonAgregar('Arroz costeño').click();
      fixture.detectChanges();
      cambiarCantidad('Arroz costeño', '6');

      expect(porTestId('error-carrito')?.textContent).toContain(
        'Stock insuficiente para "Arroz costeño": disponible 5, solicitado 6',
      );
      expect(inputCantidad('Arroz costeño').value).toBe('1');
      expect(porTestId('total')?.textContent).toContain('S/ 4.50');
    });

    it.each(['0', '-2', '1.5', ''])('rechaza la cantidad "%s"', (valor) => {
      botonAgregar('Agua 500 ml').click();
      fixture.detectChanges();
      cambiarCantidad('Agua 500 ml', valor);
      expect(porTestId('error-carrito')).not.toBeNull();
      expect(inputCantidad('Agua 500 ml').value).toBe('1');
    });

    it('no deja agregar más unidades de las que hay en total', () => {
      botonAgregar('Arroz costeño').click();
      fixture.detectChanges();
      cambiarCantidad('Arroz costeño', '5');
      botonAgregar('Arroz costeño').click();
      fixture.detectChanges();
      expect(porTestId('error-carrito')?.textContent).toContain('solicitado 6');
      expect(inputCantidad('Arroz costeño').value).toBe('5');
    });

    it('vaciar deja el carrito en blanco', () => {
      botonAgregar('Agua 500 ml').click();
      fixture.detectChanges();
      Array.from(raiz().querySelectorAll('button'))
        .find((b) => b.textContent?.trim() === 'Vaciar')!
        .click();
      fixture.detectChanges();
      expect(porTestId('carrito-vacio')).not.toBeNull();
    });
  });

  describe('registrar la venta', () => {
    beforeEach(() => {
      responderCatalogo();
      botonAgregar('Agua 500 ml').click();
      fixture.detectChanges();
      cambiarCantidad('Agua 500 ml', '3');
    });

    it('envía solo producto y cantidad, nunca el precio', () => {
      botonRegistrar().click();
      const req = http.expectOne((r) => r.method === 'POST');
      expect(req.request.url).toBe(urlApi('/ventas'));
      expect(req.request.body).toEqual({ items: [{ productoId: 1, cantidad: 3 }] });
      req.flush(ventaApi());
      fixture.detectChanges();
      responderCatalogo();
    });

    it('al confirmarse, muestra el resumen, vacía el carrito y refresca el stock', () => {
      botonRegistrar().click();
      fixture.detectChanges();
      expect(botonRegistrar().disabled).toBe(true);
      expect(botonRegistrar().textContent).toContain('Registrando');

      http
        .expectOne((r) => r.method === 'POST')
        .flush(ventaApi({ id: 12, total: '6.00', cantidadArticulos: 3 }));
      fixture.detectChanges();

      expect(porTestId('confirmacion')?.textContent).toContain('#12');
      expect(porTestId('confirmacion')?.textContent).toContain('S/ 6.00');
      expect(porTestId('confirmacion')?.textContent).toContain('3 artículos');
      expect(porTestId('carrito-vacio')).not.toBeNull();

      // El catálogo se vuelve a pedir y refleja el stock descontado (10 - 3 = 7).
      responderCatalogo([{ ...agua, stock: 7 }, arroz]);
      expect(raiz().textContent).toContain('stock 7');
    });

    it('si la API rechaza por stock, muestra el motivo, conserva el carrito y refresca el stock', () => {
      botonRegistrar().click();
      http
        .expectOne((r) => r.method === 'POST')
        .flush(
          { message: 'Stock insuficiente para "Agua 500 ml": disponible 2, solicitado 3' },
          { status: 422, statusText: 'Unprocessable Entity' },
        );
      fixture.detectChanges();

      expect(porTestId('error-venta')?.textContent).toContain('disponible 2, solicitado 3');
      expect(porTestId('confirmacion')).toBeNull();
      expect(filasCarrito()).toHaveLength(1);
      expect(botonRegistrar().disabled).toBe(false);

      responderCatalogo([{ ...agua, stock: 2 }, arroz]);
      // La línea ahora muestra el stock real, y ya no se puede acumular más.
      expect(filasCarrito()[0].textContent).toContain('stock 2');
    });

    it('si no hay conexión con la API, lo informa y no pierde la venta', () => {
      botonRegistrar().click();
      http
        .expectOne((r) => r.method === 'POST')
        .flush(null, { status: 0, statusText: 'Unknown Error' });
      fixture.detectChanges();
      expect(porTestId('error-venta')?.textContent).toContain(
        'No se pudo conectar con el servidor',
      );
      expect(filasCarrito()).toHaveLength(1);
      responderCatalogo();
    });
  });
});
