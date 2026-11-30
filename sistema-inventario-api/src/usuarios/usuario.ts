import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { ROLES, Rol } from './rol.js';

export const CLAVE_LONGITUD_MINIMA = 8;
export const CLAVE_LONGITUD_MAXIMA = 128;

const FORMATO_NOMBRE_USUARIO = /^[a-z0-9._-]{3,30}$/;

/** Datos para construir un usuario. */
export interface DatosUsuario {
  id?: number;
  nombreUsuario: string;
  nombreCompleto: string;
  rol: Rol;
  claveHash: string;
  activo?: boolean;
  creadoEn?: Date;
}

/** Fila tal como la devuelve `pg`. */
export interface FilaUsuario {
  id: number;
  nombre_usuario: string;
  nombre_completo: string;
  rol: Rol;
  clave_hash: string;
  estado: boolean;
  creado_el: Date;
}

/**
 * Cuenta del sistema. Encapsula sus reglas (formato del nombre de usuario, rol válido,
 * contraseña obligatoria) y nunca expone el hash en `toJSON()`.
 */
export class Usuario {
  private _id?: number;
  private readonly _nombreUsuario: string;
  private readonly _nombreCompleto: string;
  private readonly _rol: Rol;
  private _claveHash: string;
  private _activo: boolean;
  private readonly _creadoEn?: Date;

  /**
   * @param datos Valores iniciales.
   * @throws {ReglaNegocioError} Si algún dato no cumple las reglas.
   */
  constructor(datos: DatosUsuario) {
    this._id = datos.id;
    this._nombreUsuario = Usuario.normalizarNombreUsuario(datos.nombreUsuario);
    if (!FORMATO_NOMBRE_USUARIO.test(this._nombreUsuario)) {
      throw new ReglaNegocioError(
        'El nombre de usuario debe tener de 3 a 30 caracteres: letras, números, punto, guion o guion bajo',
      );
    }
    const nombreCompleto = datos.nombreCompleto?.trim() ?? '';
    if (nombreCompleto === '' || nombreCompleto.length > 120) {
      throw new ReglaNegocioError(
        'El nombre completo es obligatorio y no puede superar 120 caracteres',
      );
    }
    this._nombreCompleto = nombreCompleto;
    if (!ROLES.includes(datos.rol)) {
      throw new ReglaNegocioError(`El rol "${datos.rol}" no existe`);
    }
    this._rol = datos.rol;
    if (!datos.claveHash) {
      throw new ReglaNegocioError('El usuario necesita una contraseña');
    }
    this._claveHash = datos.claveHash;
    this._activo = datos.activo ?? true;
    this._creadoEn = datos.creadoEn;
  }

  /** Reconstruye el usuario desde una fila de `usuarios`. */
  static desdeFila(fila: FilaUsuario): Usuario {
    return new Usuario({
      id: fila.id,
      nombreUsuario: fila.nombre_usuario,
      nombreCompleto: fila.nombre_completo,
      rol: fila.rol,
      claveHash: fila.clave_hash,
      activo: fila.estado,
      creadoEn: fila.creado_el,
    });
  }

  /** El nombre de usuario no distingue mayúsculas ni espacios en los bordes. */
  static normalizarNombreUsuario(nombreUsuario: string): string {
    return (nombreUsuario ?? '').trim().toLowerCase();
  }

  /**
   * @param clave Contraseña candidata.
   * @throws {ReglaNegocioError} Si no tiene entre 8 y 128 caracteres.
   */
  static validarClave(clave: string): void {
    if (
      typeof clave !== 'string' ||
      clave.length < CLAVE_LONGITUD_MINIMA ||
      clave.length > CLAVE_LONGITUD_MAXIMA
    ) {
      throw new ReglaNegocioError(
        `La contraseña debe tener entre ${CLAVE_LONGITUD_MINIMA} y ${CLAVE_LONGITUD_MAXIMA} caracteres`,
      );
    }
  }

  get id(): number | undefined {
    return this._id;
  }

  get nombreUsuario(): string {
    return this._nombreUsuario;
  }

  get nombreCompleto(): string {
    return this._nombreCompleto;
  }

  get rol(): Rol {
    return this._rol;
  }

  get claveHash(): string {
    return this._claveHash;
  }

  get activo(): boolean {
    return this._activo;
  }

  get esAdministrador(): boolean {
    return this._rol === Rol.ADMINISTRADOR;
  }

  /** Asigna el id generado por la base; solo una vez. */
  asignarId(id: number): void {
    if (this._id !== undefined) {
      throw new ReglaNegocioError('El usuario ya tiene un id asignado');
    }
    this._id = id;
  }

  /** El administrador puede todo; los demás solo lo que su rol permite. */
  puedeAccederA(rolesPermitidos: readonly Rol[]): boolean {
    return this.esAdministrador || rolesPermitidos.includes(this._rol);
  }

  /** Bloquea el acceso de inmediato (el guard lo comprueba en cada petición). */
  desactivar(): void {
    this._activo = false;
  }

  activar(): void {
    this._activo = true;
  }

  /** @param claveHash Nuevo hash (la contraseña ya validada y hasheada). */
  cambiarClaveHash(claveHash: string): void {
    if (!claveHash) {
      throw new ReglaNegocioError('El usuario necesita una contraseña');
    }
    this._claveHash = claveHash;
  }

  /** Nunca expone la contraseña ni su hash. */
  toJSON() {
    return {
      id: this._id,
      nombreUsuario: this._nombreUsuario,
      nombreCompleto: this._nombreCompleto,
      rol: this._rol,
      activo: this._activo,
      creadoEn: this._creadoEn,
    };
  }
}
