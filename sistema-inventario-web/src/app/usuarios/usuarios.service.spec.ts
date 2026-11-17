import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { urlApi, usuarioApi } from '../../testing/muestras';
import { Rol } from '../auth/rol';
import { Usuario } from '../auth/usuario';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService', () => {
  let servicio: UsuariosService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(UsuariosService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('listar devuelve instancias de Usuario', () => {
    let lista: Usuario[] = [];
    servicio.listar().subscribe((l) => (lista = l));
    const req = http.expectOne(urlApi('/usuarios'));
    expect(req.request.method).toBe('GET');
    req.flush([usuarioApi({ id: 1 }), usuarioApi({ id: 2, nombreUsuario: 'luis' })]);

    expect(lista).toHaveLength(2);
    expect(lista[0]).toBeInstanceOf(Usuario);
  });

  it('crear envía los datos del nuevo usuario', () => {
    const datos = {
      nombreUsuario: 'rosa',
      nombreCompleto: 'Rosa Díaz',
      rol: Rol.VENTAS,
      clave: 'clave-segura-1',
    };
    let creado: Usuario | undefined;
    servicio.crear(datos).subscribe((u) => (creado = u));
    const req = http.expectOne(urlApi('/usuarios'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(datos);
    req.flush(usuarioApi({ id: 5, nombreUsuario: 'rosa' }));
    expect(creado?.id).toBe(5);
  });

  it('desactivar y activar usan el id de la cuenta', () => {
    servicio.desactivar(3).subscribe();
    const baja = http.expectOne(urlApi('/usuarios/3/desactivar'));
    expect(baja.request.method).toBe('PATCH');
    baja.flush(usuarioApi({ id: 3, activo: false }));

    servicio.activar(3).subscribe();
    http.expectOne(urlApi('/usuarios/3/activar')).flush(usuarioApi({ id: 3 }));
  });

  it('restablecerClave envía solo la contraseña nueva', () => {
    servicio.restablecerClave(3, 'otra-clave-nueva').subscribe();
    const req = http.expectOne(urlApi('/usuarios/3/clave'));
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ clave: 'otra-clave-nueva' });
    req.flush(usuarioApi({ id: 3 }));
  });
});
