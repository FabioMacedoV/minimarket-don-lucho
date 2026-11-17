import { usuarioApi } from '../../testing/muestras';
import { Rol } from './rol';
import { Usuario } from './usuario';

describe('Usuario', () => {
  it('se arma con lo que devuelve la API', () => {
    const usuario = Usuario.desdeApi(
      usuarioApi({ id: 7, nombreUsuario: 'luis', rol: Rol.INVENTARIO }),
    );
    expect(usuario).toBeInstanceOf(Usuario);
    expect(usuario.id).toBe(7);
    expect(usuario.nombreUsuario).toBe('luis');
    expect(usuario.activo).toBe(true);
  });

  it.each([
    [Rol.ADMINISTRADOR, 'Administrador'],
    [Rol.VENTAS, 'Ventas'],
    [Rol.INVENTARIO, 'Inventario'],
  ])('el rol %s se muestra como «%s»', (rol, etiqueta) => {
    expect(Usuario.desdeApi(usuarioApi({ rol })).etiquetaRol).toBe(etiqueta);
  });

  it('un usuario solo accede a lo que su rol permite', () => {
    const ventas = Usuario.desdeApi(usuarioApi({ rol: Rol.VENTAS }));
    expect(ventas.puedeAccederA([Rol.VENTAS])).toBe(true);
    expect(ventas.puedeAccederA([Rol.INVENTARIO])).toBe(false);
    expect(ventas.puedeAccederA([])).toBe(false);
  });

  it('el administrador accede a todo', () => {
    const admin = Usuario.desdeApi(usuarioApi({ rol: Rol.ADMINISTRADOR }));
    expect(admin.esAdministrador).toBe(true);
    expect(admin.puedeAccederA([Rol.VENTAS])).toBe(true);
    expect(admin.puedeAccederA([Rol.INVENTARIO])).toBe(true);
  });
});
