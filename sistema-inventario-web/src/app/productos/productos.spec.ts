import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { abrirSesionComo, categoriaApi, productoApi, urlApi } from '../../testing/muestras';
import { Rol } from '../auth/rol';
import { ProductosPagina } from './productos';

describe('ProductosPagina', () => {
  let fixture: ComponentFixture<ProductosPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const filas = () => Array.from(raiz().querySelectorAll('tbody tr'));
  const boton = (nombre: string) =>
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.trim() === nombre)!;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(`#${id}`)!;
  const escribir = (id: string, valor: string) => {
    const input = campo(id);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const catalogo = [
    productoApi({
      id: 1,
      codigo: 'AGUA',
      nombre: 'Agua 500 ml',
      precio: '2.00',
      stock: 3,
      stockMinimo: 5,
    }),
    productoApi({
      id: 2,
      codigo: 'ARR',
      nombre: 'Arroz costeño',
      precio: '4.50',
      stock: 20,
      stockMinimo: 5,
    }),
  ];

  const categorias = [
    categoriaApi({ id: 1, nombre: 'Bebidas' }),
    categoriaApi({ id: 2, nombre: 'Abarrotes' }),
  ];

  /** Responde la carga de categorías que hace el formulario al abrirse por primera vez. */
  const responderCategorias = (lista = categorias) => {
    http.expectOne((r) => r.url === urlApi('/categorias') && r.method === 'GET').flush(lista);
    fixture.detectChanges();
  };

  /** Responde la carga del listado (la inicial o la posterior a una acción). */
  const responderListado = (lista = catalogo, incluirInactivos = false) => {
    const req = http.expectOne((r) => r.url === urlApi('/productos') && r.method === 'GET');
    expect(req.request.params.get('incluirInactivos')).toBe(incluirInactivos ? 'true' : null);
    req.flush(lista);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProductosPagina],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    abrirSesionComo(Rol.INVENTARIO);
    fixture = TestBed.createComponent(ProductosPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  describe('listado', () => {
    it('muestra los productos con precio, stock y la alerta de stock bajo', () => {
      responderListado();
      expect(filas()).toHaveLength(2);
      expect(filas()[0].textContent).toContain('Agua 500 ml');
      expect(filas()[0].textContent).toContain('S/ 2.00');
      expect(filas()[0].querySelector('[data-testid="stock-bajo"]')).not.toBeNull();
      expect(filas()[1].querySelector('[data-testid="stock-bajo"]')).toBeNull();
    });

    it('muestra un mensaje cuando no hay productos', () => {
      responderListado([]);
      expect(raiz().querySelector('[data-testid="sin-productos"]')?.textContent).toContain(
        'Aún no hay productos',
      );
    });

    it('informa si la API falla', () => {
      http
        .expectOne((r) => r.url === urlApi('/productos'))
        .flush({}, { status: 500, statusText: 'Server Error' });
      fixture.detectChanges();
      expect(texto()).toContain('No se pudieron cargar los productos (error 500)');
    });

    it('filtra en pantalla por código o nombre, sin distinguir mayúsculas', () => {
      responderListado();
      escribir('busqueda', 'ARROZ');
      expect(filas()).toHaveLength(1);
      expect(filas()[0].textContent).toContain('ARR');

      escribir('busqueda', 'agua');
      expect(filas()).toHaveLength(1);

      escribir('busqueda', 'zzz');
      expect(filas()).toHaveLength(0);
      expect(texto()).toContain('Ningún producto coincide con la búsqueda');
    });

    it('al mostrar desactivados vuelve a pedir el listado con incluirInactivos', () => {
      responderListado();
      const casilla = raiz().querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      casilla.click();
      fixture.detectChanges();
      responderListado(
        [...catalogo, productoApi({ id: 3, codigo: 'OLD', nombre: 'Viejo', activo: false })],
        true,
      );
      expect(filas()).toHaveLength(3);
      expect(filas()[2].textContent).toContain('Desactivado');
      expect(filas()[2].textContent).toContain('Activar');
      expect(filas()[2].querySelector('[data-testid="stock-bajo"]')).toBeNull();
    });
  });

  describe('crear', () => {
    beforeEach(() => {
      responderListado();
      boton('Nuevo producto').click();
      fixture.detectChanges();
      responderCategorias();
    });

    it('no envía nada si el formulario es inválido y muestra qué falta', () => {
      boton('Guardar').click();
      fixture.detectChanges();
      http.expectNone((r) => r.method === 'POST');
      expect(texto()).toContain('El nombre es obligatorio');
      expect(texto()).toContain('Ingresa un precio');
    });

    it('sin código envía la solicitud sin él y muestra el código interno generado', () => {
      escribir('nombre', 'Pan francés');
      escribir('precio', '0.30');
      boton('Guardar').click();
      const req = http.expectOne((r) => r.method === 'POST');
      expect(req.request.body).toEqual({ nombre: 'Pan francés', precio: 0.3, stockMinimo: 0 });
      req.flush(productoApi({ id: 9, codigo: 'INT-001', nombre: 'Pan francés', precio: '0.30' }));
      fixture.detectChanges();
      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        'creado con el código INT-001',
      );
      responderListado();
    });

    it('rechaza un código de barras mal escrito sin llamar a la API', () => {
      escribir('codigo', '7750182001390');
      escribir('nombre', 'Inca Kola');
      escribir('precio', '3');
      boton('Guardar').click();
      fixture.detectChanges();
      http.expectNone((r) => r.method === 'POST');
      expect(texto()).toContain('el dígito verificador no coincide');
    });

    it('el Enter del lector en el código pasa al nombre sin enviar el formulario', () => {
      escribir('codigo', '7750182001397');
      const evento = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
      campo('codigo').dispatchEvent(evento);
      fixture.detectChanges();
      expect(evento.defaultPrevented).toBe(true);
      expect(document.activeElement?.id).toBe('nombre');
      http.expectNone((r) => r.method === 'POST');
    });

    it.each(['-1', '1.234'])('rechaza el precio %s', (precio) => {
      escribir('codigo', 'X');
      escribir('nombre', 'X');
      escribir('precio', precio);
      boton('Guardar').click();
      http.expectNone((r) => r.method === 'POST');
    });

    it('crea el producto con los datos del formulario y recarga el listado', () => {
      escribir('codigo', 'LECHE');
      escribir('nombre', 'Leche entera');
      escribir('precio', '4.20');
      escribir('stockMinimo', '6');
      boton('Guardar').click();

      const req = http.expectOne((r) => r.method === 'POST');
      expect(req.request.url).toBe(urlApi('/productos'));
      expect(req.request.body).toEqual({
        codigo: 'LECHE',
        nombre: 'Leche entera',
        precio: 4.2,
        stockMinimo: 6,
      });
      req.flush(productoApi({ id: 9, codigo: 'LECHE', nombre: 'Leche entera', precio: '4.20' }));
      fixture.detectChanges();

      expect(raiz().querySelector('form')).toBeNull();
      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        'Producto "Leche entera" creado',
      );
      responderListado();
    });

    it('muestra el error de la API (código duplicado) y deja el formulario abierto', () => {
      escribir('codigo', 'AGUA');
      escribir('nombre', 'Otra agua');
      escribir('precio', '1');
      boton('Guardar').click();

      http
        .expectOne((r) => r.method === 'POST')
        .flush(
          { message: 'Ya existe un producto con el código "AGUA"' },
          { status: 422, statusText: 'Unprocessable Entity' },
        );
      fixture.detectChanges();

      expect(raiz().querySelector('[data-testid="error-formulario"]')?.textContent).toContain(
        'Ya existe un producto con el código "AGUA"',
      );
      expect(raiz().querySelector('form')).not.toBeNull();
    });

    it('cancelar cierra el formulario sin enviar nada', () => {
      boton('Cancelar').click();
      fixture.detectChanges();
      expect(raiz().querySelector('form')).toBeNull();
    });
  });

  describe('editar', () => {
    beforeEach(() => {
      responderListado();
      boton('Editar').click();
      fixture.detectChanges();
      responderCategorias();
    });

    it('carga los datos del producto y no deja cambiar el código', () => {
      expect(campo('codigo').value).toBe('AGUA');
      expect(campo('codigo').disabled).toBe(true);
      expect(campo('nombre').value).toBe('Agua 500 ml');
      expect(campo('precio').value).toBe('2');
      expect(texto()).toContain('Editar producto');
    });

    it('envía nombre, precio, stock mínimo y categoría (nunca código ni stock)', () => {
      escribir('nombre', 'Agua mineral');
      escribir('precio', '2.5');
      boton('Guardar').click();

      const req = http.expectOne((r) => r.method === 'PATCH');
      expect(req.request.url).toBe(urlApi('/productos/1'));
      expect(req.request.body).toEqual({
        nombre: 'Agua mineral',
        precio: 2.5,
        stockMinimo: 5,
        idCategoria: null,
      });
      req.flush(productoApi({ nombre: 'Agua mineral', precio: '2.50' }));
      fixture.detectChanges();

      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        'Producto "Agua mineral" actualizado',
      );
      responderListado();
    });
  });

  describe('categorías', () => {
    const conCategorias = [
      productoApi({ id: 1, codigo: 'AGUA', nombre: 'Agua', idCategoria: 1, categoria: 'Bebidas' }),
      productoApi({
        id: 2,
        codigo: 'ARR',
        nombre: 'Arroz',
        idCategoria: 2,
        categoria: 'Abarrotes',
      }),
      productoApi({ id: 3, codigo: 'VELA', nombre: 'Vela' }),
    ];
    const elegir = (id: string, valor: string) => {
      const select = raiz().querySelector<HTMLSelectElement>(`#${id}`)!;
      select.value = valor;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };

    it('muestra la categoría de cada producto y «—» si no tiene', () => {
      responderListado(conCategorias);
      expect(filas()[0].textContent).toContain('Bebidas');
      expect(filas()[2].textContent).toContain('—');
    });

    it('filtra en pantalla por categoría o por «Sin categoría»', () => {
      responderListado(conCategorias);
      elegir('filtroCategoria', 'Abarrotes');
      expect(filas().map((f) => f.getAttribute('data-producto'))).toEqual(['ARR']);
      elegir('filtroCategoria', 'sin');
      expect(filas().map((f) => f.getAttribute('data-producto'))).toEqual(['VELA']);
      elegir('filtroCategoria', '');
      expect(filas()).toHaveLength(3);
    });

    it('el formulario ofrece solo las categorías activas y envía la elegida', () => {
      responderListado();
      boton('Nuevo producto').click();
      fixture.detectChanges();
      responderCategorias([...categorias, categoriaApi({ id: 3, nombre: 'Vieja', activo: false })]);
      const opciones = Array.from(
        raiz().querySelectorAll<HTMLOptionElement>('#idCategoria option'),
      ).map((o) => o.textContent?.trim());
      expect(opciones).toEqual(['Sin categoría', 'Bebidas', 'Abarrotes']);

      escribir('codigo', 'COLA');
      escribir('nombre', 'Gaseosa');
      escribir('precio', '3');
      elegir('idCategoria', '1');
      boton('Guardar').click();
      const req = http.expectOne((r) => r.method === 'POST');
      expect(req.request.body).toEqual({
        codigo: 'COLA',
        nombre: 'Gaseosa',
        precio: 3,
        stockMinimo: 0,
        idCategoria: 1,
      });
      req.flush(productoApi({ id: 9, codigo: 'COLA', idCategoria: 1, categoria: 'Bebidas' }));
      fixture.detectChanges();
      responderListado();
    });

    it('al editar preselecciona la categoría, puede quitarla y no vuelve a pedir la lista', () => {
      responderListado(conCategorias);
      boton('Editar').click();
      fixture.detectChanges();
      responderCategorias();
      expect(raiz().querySelector<HTMLSelectElement>('#idCategoria')!.value).toBe('1');
      elegir('idCategoria', '');
      boton('Guardar').click();
      const req = http.expectOne((r) => r.method === 'PATCH');
      expect(req.request.body).toMatchObject({ idCategoria: null });
      req.flush(productoApi());
      fixture.detectChanges();
      responderListado(conCategorias);

      // Segunda apertura: usa las categorías ya cargadas (http.verify lo comprueba).
      boton('Editar').click();
      fixture.detectChanges();
      expect(raiz().querySelector('form')).not.toBeNull();
    });
  });

  describe('paginación', () => {
    const muchos = Array.from({ length: 23 }, (_, i) =>
      productoApi({
        id: i + 1,
        codigo: `P${String(i + 1).padStart(2, '0')}`,
        nombre: `Producto ${i + 1}`,
      }),
    );
    const paginador = () => raiz().querySelector('[data-testid="paginador"]');
    const pulsar = (etiqueta: string) => {
      raiz().querySelector<HTMLButtonElement>(`[aria-label="${etiqueta}"]`)!.click();
      fixture.detectChanges();
    };

    it('muestra 10 por página, el conteo y navega entre páginas', () => {
      responderListado(muchos);
      expect(filas()).toHaveLength(10);
      expect(paginador()?.textContent).toContain('1–10 de 23 productos');

      pulsar('Página siguiente');
      expect(filas()[0].getAttribute('data-producto')).toBe('P11');
      pulsar('Página 3');
      expect(filas()).toHaveLength(3);
      expect(paginador()?.textContent).toContain('21–23 de 23');
      expect(
        raiz().querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')!.disabled,
      ).toBe(true);
    });

    it('al buscar, la paginación se ajusta a los resultados', () => {
      responderListado(muchos);
      pulsar('Página 3');
      escribir('busqueda', 'Producto 2');
      // "Producto 2" y "Producto 20" a "Producto 23": 5 resultados en una sola página.
      expect(filas()).toHaveLength(5);
      expect(paginador()?.textContent).toContain('1–5 de 5');
      expect(raiz().querySelector('[aria-label="Paginación"]')).toBeNull();
    });

    it('con pocos productos solo muestra el conteo, sin controles', () => {
      responderListado();
      expect(paginador()?.textContent).toContain('1–2 de 2 productos');
      expect(raiz().querySelector('[aria-label="Paginación"]')).toBeNull();
    });
  });

  describe('activar y desactivar', () => {
    it('desactiva un producto activo y recarga', () => {
      responderListado();
      boton('Desactivar').click();

      const req = http.expectOne((r) => r.method === 'PATCH');
      expect(req.request.url).toBe(urlApi('/productos/1/desactivar'));
      req.flush(productoApi({ activo: false }));
      fixture.detectChanges();

      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain('desactivado');
      responderListado([catalogo[1]]);
      expect(filas()).toHaveLength(1);
    });

    it('activa un producto desactivado', () => {
      responderListado([productoApi({ id: 3, codigo: 'OLD', nombre: 'Viejo', activo: false })]);
      boton('Activar').click();

      const req = http.expectOne((r) => r.method === 'PATCH');
      expect(req.request.url).toBe(urlApi('/productos/3/activar'));
      req.flush(productoApi({ id: 3, activo: true }));
      fixture.detectChanges();
      responderListado();
    });

    it('muestra el error si la API rechaza el cambio', () => {
      responderListado();
      boton('Desactivar').click();
      http
        .expectOne((r) => r.method === 'PATCH')
        .flush(
          { message: 'No existe el producto con id 1' },
          { status: 404, statusText: 'Not Found' },
        );
      fixture.detectChanges();
      expect(texto()).toContain('No existe el producto con id 1');
    });
  });
});

describe('ProductosPagina según el rol', () => {
  let fixture: ComponentFixture<ProductosPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const botones = () =>
    Array.from(raiz().querySelectorAll('button')).map((b) => b.textContent?.trim());

  const abrirComo = (rol: Rol) => {
    TestBed.configureTestingModule({
      imports: [ProductosPagina],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    abrirSesionComo(rol);
    fixture = TestBed.createComponent(ProductosPagina);
    fixture.detectChanges();
    http
      .expectOne((r) => r.url === urlApi('/productos') && r.method === 'GET')
      .flush([productoApi({ id: 1, codigo: 'AGUA', nombre: 'Agua 500 ml' })]);
    fixture.detectChanges();
  };

  afterEach(() => http.verify());

  it('ventas ve el catálogo y el stock, pero sin poder modificarlo', () => {
    abrirComo(Rol.VENTAS);
    expect(raiz().querySelector('tr[data-producto="AGUA"]')).not.toBeNull();
    expect(raiz().textContent).toContain('Agua 500 ml');

    expect(botones()).not.toContain('Nuevo producto');
    expect(botones()).not.toContain('Editar');
    expect(botones()).not.toContain('Desactivar');
    expect(raiz().textContent).not.toContain('Acciones');
  });

  it('inventario ve los botones para crear, editar y desactivar', () => {
    abrirComo(Rol.INVENTARIO);
    expect(botones()).toEqual(expect.arrayContaining(['Nuevo producto', 'Editar', 'Desactivar']));
  });

  it('el administrador también puede modificar el catálogo', () => {
    abrirComo(Rol.ADMINISTRADOR);
    expect(botones()).toContain('Nuevo producto');
  });
});
