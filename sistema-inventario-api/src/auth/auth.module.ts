import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { AccesoGuard } from './acceso.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

const SECRETO_LONGITUD_MINIMA = 32;

@Module({
  imports: [
    UsuariosModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret || secret.length < SECRETO_LONGITUD_MINIMA) {
          throw new Error(
            `JWT_SECRET es obligatorio y debe tener al menos ${SECRETO_LONGITUD_MINIMA} caracteres`,
          );
        }
        return {
          secret,
          signOptions: {
            expiresIn: (config.get<string>('JWT_EXPIRA') ??
              '8h') as JwtSignOptions['expiresIn'],
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AccesoGuard }],
})
/**
 * Configura JWT (exige `JWT_SECRET` de al menos 32 caracteres; la API no arranca sin él)
 * y registra `AccesoGuard` como guard global: toda ruta exige sesión salvo `@Publico()`.
 */
export class AuthModule {}
