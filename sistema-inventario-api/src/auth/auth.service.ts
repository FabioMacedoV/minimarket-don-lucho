import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { HasheadorClave } from '../usuarios/hasheador-clave.js';
import { Usuario } from '../usuarios/usuario.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { LimitadorIntentos } from './limitador-intentos.js';

/** Respuesta de un inicio de sesión correcto. */
export interface SesionIniciada {
  token: string;
  usuario: ReturnType<Usuario['toJSON']>;
}

/** Inicio de sesión: verifica credenciales, limita intentos y emite el JWT. */
@Injectable()
export class AuthService {
  private readonly limitador = new LimitadorIntentos();
  // Se compara contra este hash cuando el usuario no existe, para que tardar
  // lo mismo no delate qué nombres de usuario son válidos.
  private hashDeRelleno?: Promise<string>;

  constructor(
    private readonly usuarios: UsuariosService,
    private readonly hasheador: HasheadorClave,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Valida las credenciales y emite un token firmado que solo contiene el id (`sub`).
   * Usa el mismo mensaje para usuario inexistente, clave incorrecta o cuenta inactiva.
   * @param nombreUsuario Nombre de usuario (no distingue mayúsculas).
   * @param clave Contraseña en texto plano (nunca se guarda ni se registra).
   * @returns Token y datos públicos del usuario.
   * @throws {UnauthorizedException} Si las credenciales no son válidas.
   * @throws {HttpException} 429 tras 5 intentos fallidos en 15 minutos.
   */
  async iniciarSesion(
    nombreUsuario: string,
    clave: string,
  ): Promise<SesionIniciada> {
    const identificador = Usuario.normalizarNombreUsuario(nombreUsuario);
    if (this.limitador.estaBloqueado(identificador)) {
      throw new HttpException(
        'Demasiados intentos fallidos. Espera unos minutos e inténtalo de nuevo',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const usuario = await this.usuarios.buscarPorNombreUsuario(identificador);
    const claveCorrecta = await this.hasheador.verificar(
      clave,
      usuario?.claveHash ?? (await this.relleno()),
    );

    if (!usuario || !claveCorrecta || !usuario.activo) {
      this.limitador.registrarFallo(identificador);
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    this.limitador.reiniciar(identificador);
    const token = await this.jwt.signAsync({ sub: usuario.id });
    return { token, usuario: usuario.toJSON() };
  }

  /** Hash fijo para comparar cuando el usuario no existe y así no delatarlo por el tiempo de respuesta. */
  private relleno(): Promise<string> {
    this.hashDeRelleno ??= this.hasheador.hashear('relleno-sin-uso');
    return this.hashDeRelleno;
  }
}
