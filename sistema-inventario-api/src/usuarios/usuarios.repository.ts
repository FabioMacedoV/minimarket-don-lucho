import { Inject, Injectable } from '@nestjs/common';
import type { Pool } from 'pg';
import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { PG_POOL } from '../database/database.module.js';
import { Usuario, type FilaUsuario } from './usuario.js';

const COLUMNAS =
  'id, nombre_usuario, nombre_completo, rol, clave_hash, activo, creado_en';
const CODIGO_VIOLACION_UNICA = '23505';

@Injectable()
export class UsuariosRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async crear(usuario: Usuario): Promise<Usuario> {
    try {
      const { rows } = await this.pool.query<{ id: number }>(
        `INSERT INTO usuario (nombre_usuario, nombre_completo, rol, clave_hash, activo)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [
          usuario.nombreUsuario,
          usuario.nombreCompleto,
          usuario.rol,
          usuario.claveHash,
          usuario.activo,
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

  async buscarPorId(id: number): Promise<Usuario | null> {
    const { rows } = await this.pool.query<FilaUsuario>(
      `SELECT ${COLUMNAS} FROM usuario WHERE id = $1`,
      [id],
    );
    return rows[0] ? Usuario.desdeFila(rows[0]) : null;
  }

  async buscarPorNombreUsuario(nombreUsuario: string): Promise<Usuario | null> {
    const { rows } = await this.pool.query<FilaUsuario>(
      `SELECT ${COLUMNAS} FROM usuario WHERE nombre_usuario = $1`,
      [nombreUsuario],
    );
    return rows[0] ? Usuario.desdeFila(rows[0]) : null;
  }

  async listar(): Promise<Usuario[]> {
    const { rows } = await this.pool.query<FilaUsuario>(
      `SELECT ${COLUMNAS} FROM usuario ORDER BY nombre_usuario`,
    );
    return rows.map((fila) => Usuario.desdeFila(fila));
  }

  /** Solo cambia lo que una cuenta puede modificar: estado y contraseña. */
  async actualizar(usuario: Usuario): Promise<void> {
    await this.pool.query(
      'UPDATE usuario SET activo = $2, clave_hash = $3 WHERE id = $1',
      [usuario.id, usuario.activo, usuario.claveHash],
    );
  }
}
