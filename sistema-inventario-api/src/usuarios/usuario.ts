import { ReglaNegocioError } from '../common/regla-negocio.error.js';
import { ROLES, Rol } from './rol.js';

export const CLAVE_LONGITUD_MINIMA = 8;
export const CLAVE_LONGITUD_MAXIMA = 128;

const FORMATO_NOMBRE_USUARIO = /^[a-z0-9._-]{3,30}$/;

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
  activo: boolean;
  creado_en: Date;
}

export class Usuario {
  private _id?: number;
  private readonly _nombreUsuario: string;
  private readonly _nombreCompleto: string;
  private readonly _rol: Rol;
  private _claveHash: string;
  private _activo: boolean;
  private readonly _creadoEn?: Date;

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

  static desdeFila(fila: FilaUsuario): Usuario {
    return new Usuario({
      id: fila.id,
      nombreUsuario: fila.nombre_usuario,
      nombreCompleto: fila.nombre_completo,
      rol: fila.rol,
      claveHash: fila.clave_hash,
      activo: fila.activo,
      creadoEn: fila.creado_en,
    });
  }

  /** El nombre de usuario no distingue mayúsculas ni espacios en los bordes. */
  static normalizarNombreUsuario(nombreUsuario: string): string {
    return (nombreUsuario ?? '').trim().toLowerCase();
  }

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

  desactivar(): void {
    this._activo = false;
  }

  activar(): void {
    this._activo = true;
  }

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
