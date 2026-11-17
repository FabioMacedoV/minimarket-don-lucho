import { NotFoundException } from '@nestjs/common';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { HasheadorClave } from './hasheador-clave.js';
import { Rol } from './rol.js';
import { Usuario } from './usuario.js';
import { UsuariosRepository } from './usuarios.repository.js';
import { UsuariosService } from './usuarios.service.js';

/** Repositorio en memoria con la misma interfaz que el real. */
class RepositorioEnMemoria {
  readonly usuarios = new Map<number, Usuario>();
  private siguienteId = 1;

  async crear(usuario: Usuario) {
    usuario.asignarId(this.siguienteId++);
    this.usuarios.set(usuario.id!, usuario);
    return usuario;
  }

  async buscarPorId(id: number) {
    return this.usuarios.get(id) ?? null;
  }

  async buscarPorNombreUsuario(nombreUsuario: string) {
    return (
      [...this.usuarios.values()].find(
        (u) => u.nombreUsuario === nombreUsuario,
      ) ?? null
    );
  }

  async listar() {
    return [...this.usuarios.values()];
  }

  async actualizar() {}
}

describe('UsuariosService', () => {
  let repositorio: RepositorioEnMemoria;
  let hasheador: HasheadorClave;
  let servicio: UsuariosService;

  const nuevo = (cambios = {}) => ({
    nombreUsuario: 'maria',
    nombreCompleto: 'María Pérez',
    rol: Rol.VENTAS,
    clave: 'clave-de-prueba',
    ...cambios,
  });

  beforeEach(() => {
    repositorio = new RepositorioEnMemoria();
    hasheador = new HasheadorClave();
    servicio = new UsuariosService(
      repositorio as unknown as UsuariosRepository,
      hasheador,
    );
  });

  describe('crear', () => {
    it('guarda la contraseña protegida, nunca en claro', async () => {
      const usuario = await servicio.crear(nuevo());
      expect(usuario.id).toBe(1);
      expect(usuario.claveHash).not.toContain('clave-de-prueba');
      expect(
        await hasheador.verificar('clave-de-prueba', usuario.claveHash),
      ).toBe(true);
    });

    it('rechaza un nombre de usuario repetido, sin importar mayúsculas', async () => {
      await servicio.crear(nuevo());
      await expect(
        servicio.crear(nuevo({ nombreUsuario: 'MARIA' })),
      ).rejects.toThrow(/Ya existe un usuario "maria"/);
    });

    it('rechaza una contraseña corta', async () => {
      await expect(servicio.crear(nuevo({ clave: 'corta' }))).rejects.toThrow(
        ReglaNegocioError,
      );
      expect(repositorio.usuarios.size).toBe(0);
    });
  });

  describe('buscarActivoPorId', () => {
    it('devuelve al usuario activo', async () => {
      const creado = await servicio.crear(nuevo());
      expect(await servicio.buscarActivoPorId(creado.id!)).toBe(creado);
    });

    it('no devuelve a uno desactivado ni a uno inexistente', async () => {
      const creado = await servicio.crear(nuevo());
      await servicio.desactivar(creado.id!, 99);
      expect(await servicio.buscarActivoPorId(creado.id!)).toBeNull();
      expect(await servicio.buscarActivoPorId(404)).toBeNull();
    });
  });

  describe('desactivar / activar', () => {
    it('desactiva y reactiva una cuenta', async () => {
      const creado = await servicio.crear(nuevo());
      expect((await servicio.desactivar(creado.id!, 99)).activo).toBe(false);
      expect((await servicio.activar(creado.id!)).activo).toBe(true);
    });

    it('nadie puede desactivar su propia cuenta', async () => {
      const admin = await servicio.crear(
        nuevo({ nombreUsuario: 'admin', rol: Rol.ADMINISTRADOR }),
      );
      await expect(servicio.desactivar(admin.id!, admin.id!)).rejects.toThrow(
        /propia cuenta/,
      );
      expect(admin.activo).toBe(true);
    });

    it('avisa si el usuario no existe', async () => {
      await expect(servicio.desactivar(404, 1)).rejects.toThrow(
        NotFoundException,
      );
      await expect(servicio.activar(404)).rejects.toThrow(NotFoundException);
    });
  });

  describe('restablecerClave', () => {
    it('cambia la contraseña: la nueva sirve y la anterior ya no', async () => {
      const creado = await servicio.crear(nuevo());
      await servicio.restablecerClave(creado.id!, 'clave-nueva-123');
      expect(
        await hasheador.verificar('clave-nueva-123', creado.claveHash),
      ).toBe(true);
      expect(
        await hasheador.verificar('clave-de-prueba', creado.claveHash),
      ).toBe(false);
    });

    it('rechaza una contraseña corta y un usuario inexistente', async () => {
      const creado = await servicio.crear(nuevo());
      await expect(
        servicio.restablecerClave(creado.id!, '123'),
      ).rejects.toThrow(ReglaNegocioError);
      await expect(
        servicio.restablecerClave(404, 'clave-nueva-123'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  it('listar devuelve todas las cuentas, también las desactivadas', async () => {
    const a = await servicio.crear(nuevo({ nombreUsuario: 'ana' }));
    await servicio.crear(nuevo({ nombreUsuario: 'beto' }));
    await servicio.desactivar(a.id!, 99);
    expect(await servicio.listar()).toHaveLength(2);
  });
});
