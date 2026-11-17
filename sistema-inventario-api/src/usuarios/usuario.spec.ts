import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { Rol } from './rol.js';
import { Usuario, type DatosUsuario } from './usuario.js';

const datos = (cambios: Partial<DatosUsuario> = {}): DatosUsuario => ({
  nombreUsuario: 'maria.caja',
  nombreCompleto: 'María Pérez',
  rol: Rol.VENTAS,
  claveHash: 'hash-de-prueba',
  ...cambios,
});

describe('Usuario', () => {
  describe('creación', () => {
    it('nace activo y normaliza el nombre de usuario', () => {
      const usuario = new Usuario(datos({ nombreUsuario: '  Maria.Caja ' }));
      expect(usuario.nombreUsuario).toBe('maria.caja');
      expect(usuario.activo).toBe(true);
      expect(usuario.id).toBeUndefined();
    });

    it.each(['ab', 'con espacio', 'ñandú', 'a'.repeat(31), ''])(
      'rechaza el nombre de usuario "%s"',
      (nombreUsuario) => {
        expect(() => new Usuario(datos({ nombreUsuario }))).toThrow(
          ReglaNegocioError,
        );
      },
    );

    it('rechaza un nombre completo vacío o demasiado largo', () => {
      expect(() => new Usuario(datos({ nombreCompleto: '  ' }))).toThrow(
        /nombre completo/,
      );
      expect(
        () => new Usuario(datos({ nombreCompleto: 'x'.repeat(121) })),
      ).toThrow(/nombre completo/);
    });

    it('rechaza un rol inexistente', () => {
      expect(() => new Usuario(datos({ rol: 'GERENTE' as Rol }))).toThrow(
        /rol "GERENTE"/,
      );
    });

    it('exige una contraseña ya protegida (hash)', () => {
      expect(() => new Usuario(datos({ claveHash: '' }))).toThrow(
        ReglaNegocioError,
      );
    });
  });

  describe('validarClave', () => {
    it('acepta contraseñas de 8 a 128 caracteres', () => {
      expect(() => Usuario.validarClave('12345678')).not.toThrow();
      expect(() => Usuario.validarClave('x'.repeat(128))).not.toThrow();
    });

    it.each(['1234567', 'x'.repeat(129), ''])('rechaza "%s"', (clave) => {
      expect(() => Usuario.validarClave(clave)).toThrow(ReglaNegocioError);
    });
  });

  describe('permisos', () => {
    it('un usuario solo accede a lo que su rol permite', () => {
      const ventas = new Usuario(datos({ rol: Rol.VENTAS }));
      expect(ventas.puedeAccederA([Rol.VENTAS])).toBe(true);
      expect(ventas.puedeAccederA([Rol.INVENTARIO])).toBe(false);
      expect(ventas.puedeAccederA([Rol.VENTAS, Rol.INVENTARIO])).toBe(true);
    });

    it('el administrador accede a todo', () => {
      const admin = new Usuario(datos({ rol: Rol.ADMINISTRADOR }));
      expect(admin.esAdministrador).toBe(true);
      expect(admin.puedeAccederA([Rol.VENTAS])).toBe(true);
      expect(admin.puedeAccederA([Rol.INVENTARIO])).toBe(true);
    });
  });

  describe('estado y contraseña', () => {
    it('se desactiva y se vuelve a activar', () => {
      const usuario = new Usuario(datos());
      usuario.desactivar();
      expect(usuario.activo).toBe(false);
      usuario.activar();
      expect(usuario.activo).toBe(true);
    });

    it('cambia su hash de contraseña, pero nunca a uno vacío', () => {
      const usuario = new Usuario(datos());
      usuario.cambiarClaveHash('otro-hash');
      expect(usuario.claveHash).toBe('otro-hash');
      expect(() => usuario.cambiarClaveHash('')).toThrow(ReglaNegocioError);
    });

    it('asigna el id una sola vez', () => {
      const usuario = new Usuario(datos());
      usuario.asignarId(4);
      expect(usuario.id).toBe(4);
      expect(() => usuario.asignarId(5)).toThrow(ReglaNegocioError);
    });
  });

  describe('serialización', () => {
    it('nunca expone la contraseña ni su hash', () => {
      const usuario = Usuario.desdeFila({
        id: 3,
        nombre_usuario: 'luis',
        nombre_completo: 'Luis Quispe',
        rol: Rol.INVENTARIO,
        clave_hash: 'hash-secreto',
        activo: true,
        creado_en: new Date('2026-11-01T10:00:00Z'),
      });
      const json = JSON.parse(JSON.stringify(usuario));
      expect(json).toEqual({
        id: 3,
        nombreUsuario: 'luis',
        nombreCompleto: 'Luis Quispe',
        rol: 'INVENTARIO',
        activo: true,
        creadoEn: '2026-11-01T10:00:00.000Z',
      });
      expect(JSON.stringify(usuario)).not.toContain('hash-secreto');
    });
  });
});
