import { HttpException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { HasheadorClave } from '../usuarios/hasheador-clave.js';
import { Rol } from '../usuarios/rol.js';
import { Usuario } from '../usuarios/usuario.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const hasheador = new HasheadorClave();
  const jwt = new JwtService({
    secret: 'secreto-de-prueba-de-mas-de-32-caracteres',
    signOptions: { expiresIn: '8h' },
  });
  let usuarios: Map<string, Usuario>;
  let servicio: AuthService;

  const crearUsuario = async (nombreUsuario: string, activo = true) => {
    const usuario = new Usuario({
      id: usuarios.size + 1,
      nombreUsuario,
      nombreCompleto: 'Persona de Prueba',
      rol: Rol.VENTAS,
      claveHash: await hasheador.hashear('clave-correcta'),
      activo,
    });
    usuarios.set(nombreUsuario, usuario);
    return usuario;
  };

  beforeEach(() => {
    usuarios = new Map();
    const falso = {
      buscarPorNombreUsuario: async (nombre: string) =>
        usuarios.get(nombre) ?? null,
    };
    servicio = new AuthService(
      falso as unknown as UsuariosService,
      hasheador,
      jwt,
    );
  });

  it('con las credenciales correctas entrega un token y los datos del usuario', async () => {
    const usuario = await crearUsuario('maria');
    const sesion = await servicio.iniciarSesion('maria', 'clave-correcta');

    expect(sesion.usuario).toEqual(usuario.toJSON());
    const carga = await jwt.verifyAsync<{ sub: number }>(sesion.token);
    expect(carga.sub).toBe(usuario.id);
  });

  it('el token no lleva datos sensibles', async () => {
    await crearUsuario('maria');
    const { token } = await servicio.iniciarSesion('maria', 'clave-correcta');
    const carga = JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString(),
    );
    expect(Object.keys(carga).sort()).toEqual(['exp', 'iat', 'sub']);
  });

  it('no distingue mayúsculas en el nombre de usuario', async () => {
    await crearUsuario('maria');
    await expect(
      servicio.iniciarSesion('  MARIA ', 'clave-correcta'),
    ).resolves.toBeDefined();
  });

  it('da el mismo mensaje con contraseña incorrecta, usuario inexistente o cuenta desactivada', async () => {
    await crearUsuario('maria');
    await crearUsuario('inactivo', false);

    const mensajes = await Promise.all(
      [
        ['maria', 'mala'],
        ['fantasma', 'clave-correcta'],
        ['inactivo', 'clave-correcta'],
      ].map(async ([nombre, clave]) => {
        const error = await servicio
          .iniciarSesion(nombre, clave)
          .catch((e: unknown) => e);
        expect(error).toBeInstanceOf(UnauthorizedException);
        return (error as UnauthorizedException).message;
      }),
    );
    expect(new Set(mensajes)).toEqual(
      new Set(['Usuario o contraseña incorrectos']),
    );
  });

  it('bloquea tras 5 intentos fallidos, incluso con la contraseña correcta', async () => {
    await crearUsuario('maria');
    for (let i = 0; i < 5; i++) {
      await expect(servicio.iniciarSesion('maria', 'mala')).rejects.toThrow(
        UnauthorizedException,
      );
    }
    const error = await servicio
      .iniciarSesion('maria', 'clave-correcta')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
  });

  it('un inicio de sesión correcto reinicia el conteo de fallos', async () => {
    await crearUsuario('maria');
    for (let i = 0; i < 4; i++) {
      await servicio.iniciarSesion('maria', 'mala').catch(() => undefined);
    }
    await servicio.iniciarSesion('maria', 'clave-correcta');
    for (let i = 0; i < 4; i++) {
      await servicio.iniciarSesion('maria', 'mala').catch(() => undefined);
    }
    await expect(
      servicio.iniciarSesion('maria', 'clave-correcta'),
    ).resolves.toBeDefined();
  });
});
