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

export interface SesionIniciada {
  token: string;
  usuario: ReturnType<Usuario['toJSON']>;
}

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

  private relleno(): Promise<string> {
    this.hashDeRelleno ??= this.hasheador.hashear('relleno-sin-uso');
    return this.hashDeRelleno;
  }
}
