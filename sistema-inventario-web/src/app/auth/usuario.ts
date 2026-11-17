import { ETIQUETAS_ROL, Rol } from './rol';

/** Forma exacta que devuelve la API. */
export interface UsuarioApi {
  id: number;
  nombreUsuario: string;
  nombreCompleto: string;
  rol: Rol;
  activo: boolean;
  creadoEn?: string;
}

export interface SesionApi {
  token: string;
  usuario: UsuarioApi;
}

export interface DatosNuevoUsuario {
  nombreUsuario: string;
  nombreCompleto: string;
  rol: Rol;
  clave: string;
}

export class Usuario {
  constructor(
    readonly id: number,
    readonly nombreUsuario: string,
    readonly nombreCompleto: string,
    readonly rol: Rol,
    readonly activo: boolean,
  ) {}

  static desdeApi(datos: UsuarioApi): Usuario {
    return new Usuario(
      datos.id,
      datos.nombreUsuario,
      datos.nombreCompleto,
      datos.rol,
      datos.activo,
    );
  }

  get etiquetaRol(): string {
    return ETIQUETAS_ROL[this.rol];
  }

  get esAdministrador(): boolean {
    return this.rol === Rol.ADMINISTRADOR;
  }

  /** Igual que en la API: el administrador accede a todo; los demás, solo a su rol. */
  puedeAccederA(roles: readonly Rol[]): boolean {
    return this.esAdministrador || roles.includes(this.rol);
  }
}
