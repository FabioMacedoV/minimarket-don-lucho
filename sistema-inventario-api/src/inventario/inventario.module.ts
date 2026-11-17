import { Module } from '@nestjs/common';
import { ProductosModule } from '../productos/productos.module.js';
import { InventarioController } from './inventario.controller.js';
import { InventarioService } from './inventario.service.js';
import { InventarioRepository } from './inventario.repository.js';

@Module({
  imports: [ProductosModule],
  controllers: [InventarioController],
  providers: [InventarioService, InventarioRepository],
  exports: [InventarioRepository],
})
export class InventarioModule {}
