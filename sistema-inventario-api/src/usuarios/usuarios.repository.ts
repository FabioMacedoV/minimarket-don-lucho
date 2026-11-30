import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { PG_POOL } from '../database/database.module.js';
import { Usuario, type FilaUsuario } from './usuario.js';

const COLUMNAS =
  'id, nombre_usuario, nombre_completo, rol, clave_hash, estado, creado_el';
const CODIGO_VIOLACION_UNICA = '23505';

/** Capa de persistencia de `usuarios`: SQL parametrizado, sin reglas de negocio. */
@Injectable()
export class UsuariosRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Inserta el usuario y le asigna id.
   * @param usuario Entidad validada.
   * @param idUsuarioCreador Administrador que lo crea (`null` para el primero).
   * @throws {ReglaNegocioError} Si el nombre de usuario ya existe.
   */
  async crear(
    usuario: Usuario,
    idUsuarioCreador: number | null = null,
  ): Promise<Usuario> {
    try {
      const { rows } = await this.pool.query<{ id: number }>(
        `INSERT INTO usuarios (nombre_usuario, nombre_completo, rol, clave_hash, estado, id_usuario)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [
          usuario.nombreUsuario,
          usuario.nombreCompleto,
          usuario.rol,
          usuario.claveHash,
          usuario.activo,
          idUsuarioCreador,
        ],
      );
      usuario.asignarId(rows[0].id);
      return usuario;
    } catch (error) {
      if ((error as { code?: string }).code === CODIGO_VIOLACION_UNICA) {
        throw new ReglaNegocioError(
          `Ya existe un usuario "${usuario.nombreUsuario}"`,
        );
      }
      throw error;
    }
  }

  /** @returns El usuario o `null`. */
  async buscarPorId(id: number): Promise<Usuario | null> {
    const { rows } = await this.pool.query<FilaUsuario>(
      `SELECT ${COLUMNAS} FROM usuarios WHERE id = $1`,
      [id],
    );
    return rows[0] ? Usuario.desdeFila(rows[0]) : null;
  }

  /**
   * @param nombreUsuario Ya normalizado (minúsculas).
   * @returns El usuario o `null`.
   */
  async buscarPorNombreUsuario(nombreUsuario: string): Promise<Usuario | null> {
    const { rows } = await this.pool.query<FilaUsuario>(
      `SELECT ${COLUMNAS} FROM usuarios WHERE nombre_usuario = $1`,
      [nombreUsuario],
    );
    return rows[0] ? Usuario.desdeFila(rows[0]) : null;
  }

  /** @returns Todos los usuarios, ordenados por nombre de usuario. */
  async listar(): Promise<Usuario[]> {
    const { rows } = await this.pool.query<FilaUsuario>(
      `SELECT ${COLUMNAS} FROM usuarios ORDER BY nombre_usuario`,
    );
    return rows.map((fila) => Usuario.desdeFila(fila));
  }

  /** Solo cambia lo que una cuenta puede modificar: estado y contraseña. */
  async actualizar(usuario: Usuario): Promise<void> {
    await this.pool.query(
      'UPDATE usuarios SET estado = $2, clave_hash = $3 WHERE id = $1',
      [usuario.id, usuario.activo, usuario.claveHash],
    );
  }
}
