import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { abrirSesionComo, urlApi, usuarioApi } from '../../testing/muestras';
import { Rol } from '../auth/rol';
import { UsuariosPagina } from './usuarios';

describe('UsuariosPagina', () => {
  let fixture: ComponentFixture<UsuariosPagina>;
  let http: HttpTestingController;

  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const filas = () => Array.from(raiz().querySelectorAll('tbody tr'));
  const fila = (usuario: string) => raiz().querySelector(`tr[data-usuario="${usuario}"]`)!;
  const boton = (nombre: string) =>
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.trim() === nombre)!;
  const botonDe = (contenedor: Element, nombre: string) =>
    Array.from(contenedor.querySelectorAll('button')).find((b) => b.textContent?.trim() === nombre);
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(`#${id}`)!;
  const escribir = (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  // El administrador de la sesión es el usuario con id 1.
  const cuentas = [
    usuarioApi({ id: 1, nombreUsuario: 'admin', nombreCompleto: 'Admin', rol: Rol.ADMINISTRADOR }),
    usuarioApi({ id: 2, nombreUsuario: 'rosa', nombreCompleto: 'Rosa Díaz', rol: Rol.VENTAS }),
    usuarioApi({
      id: 3,
      nombreUsuario: 'luis',
      nombreCompleto: 'Luis Quispe',
      rol: Rol.INVENTARIO,
      activo: false,
    }),
  ];

  const responderListado = (lista = cuentas) => {
    http.expectOne((r) => r.url === urlApi('/usuarios') && r.method === 'GET').flush(lista);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UsuariosPagina],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    abrirSesionComo(Rol.ADMINISTRADOR, { id: 1, nombreUsuario: 'admin' });
    fixture = TestBed.createComponent(UsuariosPagina);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  describe('listado', () => {
    it('muestra cada cuenta con su rol y estado', () => {
      responderListado();
      expect(filas()).toHaveLength(3);
      expect(fila('rosa').textContent).toContain('Ventas');
      expect(fila('rosa').textContent).toContain('Activo');
      expect(fila('luis').textContent).toContain('Inventario');
      expect(fila('luis').textContent).toContain('Desactivado');
    });

    it('no ofrece desactivar la propia cuenta, pero sí la de los demás', () => {
      responderListado();
      expect(fila('admin').querySelector('[data-testid="tu-cuenta"]')).not.toBeNull();
      expect(botonDe(fila('admin'), 'Desactivar')).toBeUndefined();
      expect(botonDe(fila('rosa'), 'Desactivar')).toBeDefined();
      expect(botonDe(fila('luis'), 'Activar')).toBeDefined();
    });

    it('muestra el error si no se pudo cargar', () => {
      http
        .expectOne(urlApi('/usuarios'))
        .flush({ message: 'No tienes permiso' }, { status: 403, statusText: 'Forbidden' });
      fixture.detectChanges();
      expect(texto()).toContain('No tienes permiso');
    });
  });

  describe('crear usuario', () => {
    beforeEach(() => {
      responderListado();
      boton('Nuevo usuario').click();
      fixture.detectChanges();
    });

    it('abre el formulario con el rol de ventas por defecto', () => {
      expect(campo('nombreUsuario')).not.toBeNull();
      expect(raiz().querySelector<HTMLSelectElement>('#rol')!.value).toContain('VENTAS');
      expect(campo('clave').type).toBe('password');
    });

    it('no envía nada si faltan datos o la contraseña es corta', () => {
      escribir('nombreUsuario', 'ana');
      escribir('nombreCompleto', 'Ana Ruiz');
      escribir('clave', 'corta');
      boton('Crear usuario').click();
      fixture.detectChanges();

      http.expectNone((r) => r.method === 'POST');
      expect(texto()).toContain('al menos 8 caracteres');
    });

    it('rechaza nombres de usuario con espacios o símbolos', () => {
      escribir('nombreUsuario', 'ana ruiz!');
      escribir('nombreCompleto', 'Ana Ruiz');
      escribir('clave', 'clave-segura-1');
      boton('Crear usuario').click();
      fixture.detectChanges();

      http.expectNone((r) => r.method === 'POST');
      expect(texto()).toContain('letras, números, punto, guion o guion bajo');
    });

    it('crea el usuario, cierra el formulario, avisa y recarga el listado', () => {
      escribir('nombreUsuario', 'ana');
      escribir('nombreCompleto', 'Ana Ruiz');
      escribir('clave', 'clave-segura-1');
      const rol = raiz().querySelector<HTMLSelectElement>('#rol')!;
      rol.value = rol.options[1].value; // INVENTARIO
      rol.dispatchEvent(new Event('change'));
      boton('Crear usuario').click();

      const req = http.expectOne((r) => r.url === urlApi('/usuarios') && r.method === 'POST');
      expect(req.request.body).toEqual({
        nombreUsuario: 'ana',
        nombreCompleto: 'Ana Ruiz',
        rol: expect.stringMatching(/VENTAS|INVENTARIO|ADMINISTRADOR/),
        clave: 'clave-segura-1',
      });
      req.flush(usuarioApi({ id: 4, nombreUsuario: 'ana' }));
      responderListado([...cuentas, usuarioApi({ id: 4, nombreUsuario: 'ana' })]);

      expect(raiz().querySelector('#nombreUsuario')).toBeNull();
      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        '«ana» creado',
      );
      expect(filas()).toHaveLength(4);
    });

    it('muestra el error de la API (usuario repetido) y deja el formulario abierto', () => {
      escribir('nombreUsuario', 'rosa');
      escribir('nombreCompleto', 'Otra Rosa');
      escribir('clave', 'clave-segura-1');
      boton('Crear usuario').click();

      http
        .expectOne((r) => r.method === 'POST')
        .flush(
          { statusCode: 422, message: 'Ya existe un usuario "rosa"' },
          { status: 422, statusText: 'Unprocessable Entity' },
        );
      fixture.detectChanges();

      expect(raiz().querySelector('[data-testid="error-formulario"]')?.textContent).toContain(
        'Ya existe un usuario "rosa"',
      );
      expect(campo('nombreUsuario')).not.toBeNull();
    });

    it('cancelar cierra el formulario sin enviar nada', () => {
      boton('Cancelar').click();
      fixture.detectChanges();
      expect(raiz().querySelector('#nombreUsuario')).toBeNull();
    });
  });

  describe('activar y desactivar', () => {
    beforeEach(() => responderListado());

    it('desactiva una cuenta y recarga el listado', () => {
      botonDe(fila('rosa'), 'Desactivar')!.click();
      http
        .expectOne(urlApi('/usuarios/2/desactivar'))
        .flush(usuarioApi({ id: 2, nombreUsuario: 'rosa', activo: false }));
      responderListado();
      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        '«rosa» desactivado',
      );
    });

    it('reactiva una cuenta desactivada', () => {
      botonDe(fila('luis'), 'Activar')!.click();
      http
        .expectOne(urlApi('/usuarios/3/activar'))
        .flush(usuarioApi({ id: 3, nombreUsuario: 'luis' }));
      responderListado();
      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        '«luis» activado',
      );
    });

    it('muestra el error si la API lo rechaza', () => {
      botonDe(fila('rosa'), 'Desactivar')!.click();
      http
        .expectOne(urlApi('/usuarios/2/desactivar'))
        .flush({ message: 'No se pudo' }, { status: 500, statusText: 'Server Error' });
      fixture.detectChanges();
      expect(texto()).toContain('No se pudo');
    });
  });

  describe('cambiar contraseña', () => {
    beforeEach(() => {
      responderListado();
      botonDe(fila('rosa'), 'Cambiar contraseña')!.click();
      fixture.detectChanges();
    });

    it('pide la contraseña nueva para la cuenta elegida', () => {
      expect(texto()).toContain('Nueva contraseña para «rosa»');
      expect(campo('claveNueva').type).toBe('password');
    });

    it('no envía una contraseña corta', () => {
      escribir('claveNueva', '123');
      boton('Guardar').click();
      fixture.detectChanges();
      http.expectNone((r) => r.method === 'PATCH');
      expect(texto()).toContain('al menos 8 caracteres');
    });

    it('guarda la contraseña nueva y avisa', () => {
      escribir('claveNueva', 'otra-clave-nueva');
      boton('Guardar').click();

      const req = http.expectOne(urlApi('/usuarios/2/clave'));
      expect(req.request.body).toEqual({ clave: 'otra-clave-nueva' });
      req.flush(usuarioApi({ id: 2 }));
      fixture.detectChanges();

      expect(raiz().querySelector('[data-testid="mensaje"]')?.textContent).toContain(
        'Contraseña de «rosa» actualizada',
      );
      expect(raiz().querySelector('#claveNueva')).toBeNull();
    });

    it('muestra el error de la API y mantiene el formulario', () => {
      escribir('claveNueva', 'otra-clave-nueva');
      boton('Guardar').click();
      http
        .expectOne(urlApi('/usuarios/2/clave'))
        .flush({ message: 'Error al guardar' }, { status: 500, statusText: 'Server Error' });
      fixture.detectChanges();
      expect(raiz().querySelector('[data-testid="error-clave"]')?.textContent).toContain(
        'Error al guardar',
      );
    });

    it('cancelar descarta el cambio', () => {
      boton('Cancelar').click();
      fixture.detectChanges();
      expect(raiz().querySelector('#claveNueva')).toBeNull();
    });
  });
});
