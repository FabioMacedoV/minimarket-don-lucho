import { Module } from '@nestjs/common';
import { HasheadorClave } from './hasheador-clave.js';
import { UsuariosController } from './usuarios.controller.js';
import { UsuariosRepository } from './usuarios.repository.js';
import { UsuariosService } from './usuarios.service.js';

@Module({
  controllers: [UsuariosController],
  providers: [UsuariosService, UsuariosRepository, HasheadorClave],
  exports: [UsuariosService, HasheadorClave],
})
export class UsuariosModule {}
