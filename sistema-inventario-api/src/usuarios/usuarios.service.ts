import { Injectable, NotFoundException } from '@nestjs/common';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { HasheadorClave } from './hasheador-clave.js';
import type { Rol } from './rol.js';
import { Usuario } from './usuario.js';
import { UsuariosRepository } from './usuarios.repository.js';

/** Datos para crear una cuenta (la contraseña llega en texto plano y se hashea aquí). */
export interface DatosNuevoUsuario {
  nombreUsuario: string;
  nombreCompleto: string;
  rol: Rol;
  clave: string;
}

/** Reglas de negocio de las cuentas: alta, activación y cambio de contraseña. */
@Injectable()
export class UsuariosService {
  constructor(
    private readonly repositorio: UsuariosRepository,
    private readonly hasheador: HasheadorClave,
  ) {}

  /**
   * Crea una cuenta con la contraseña hasheada.
   * @param datos Datos validados.
   * @param idUsuarioCreador Administrador que la crea (auditoría).
   * @returns El usuario creado.
   * @throws {ReglaNegocioError} Si el nombre ya existe o la contraseña no es válida.
   */
  async crear(
    datos: DatosNuevoUsuario,
    idUsuarioCreador: number | null = null,
  ): Promise<Usuario> {
    Usuario.validarClave(datos.clave);
    const usuario = new Usuario({
      nombreUsuario: datos.nombreUsuario,
      nombreCompleto: datos.nombreCompleto,
      rol: datos.rol,
      claveHash: await this.hasheador.hashear(datos.clave),
    });
    if (await this.repositorio.buscarPorNombreUsuario(usuario.nombreUsuario)) {
      throw new ReglaNegocioError(
        `Ya existe un usuario "${usuario.nombreUsuario}"`,
      );
    }
    return this.repositorio.crear(usuario, idUsuarioCreador);
  }

  /** @returns Todas las cuentas. */
  listar(): Promise<Usuario[]> {
    return this.repositorio.listar();
  }

  /** @returns El usuario (sin distinguir mayúsculas) o `null`. */
  buscarPorNombreUsuario(nombreUsuario: string): Promise<Usuario | null> {
    return this.repositorio.buscarPorNombreUsuario(
      Usuario.normalizarNombreUsuario(nombreUsuario),
    );
  }

  /** Para validar sesiones: una cuenta desactivada deja de entrar de inmediato. */
  async buscarActivoPorId(id: number): Promise<Usuario | null> {
    const usuario = await this.repositorio.buscarPorId(id);
    return usuario?.activo ? usuario : null;
  }

  /**
   * @param id Cuenta a desactivar.
   * @param actorId Administrador que lo pide.
   * @throws {ReglaNegocioError} Si intenta desactivarse a sí mismo.
   * @throws {NotFoundException} Si la cuenta no existe.
   */
  async desactivar(id: number, actorId: number): Promise<Usuario> {
    if (id === actorId) {
      throw new ReglaNegocioError('No puedes desactivar tu propia cuenta');
    }
    const usuario = await this.obtener(id);
    usuario.desactivar();
    await this.repositorio.actualizar(usuario);
    return usuario;
  }

  /** @throws {NotFoundException} Si la cuenta no existe. */
  async activar(id: number): Promise<Usuario> {
    const usuario = await this.obtener(id);
    usuario.activar();
    await this.repositorio.actualizar(usuario);
    return usuario;
  }

  /**
   * Asigna una contraseña nueva (validada y hasheada).
   * @throws {ReglaNegocioError} Si la contraseña no es válida.
   */
  async restablecerClave(id: number, clave: string): Promise<Usuario> {
    Usuario.validarClave(clave);
    const usuario = await this.obtener(id);
    usuario.cambiarClaveHash(await this.hasheador.hashear(clave));
    await this.repositorio.actualizar(usuario);
    return usuario;
  }

  private async obtener(id: number): Promise<Usuario> {
    const usuario = await this.repositorio.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException(`No existe el usuario con id ${id}`);
    }
    return usuario;
  }
}
