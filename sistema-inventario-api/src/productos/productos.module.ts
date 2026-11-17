import { Module } from '@nestjs/common';
import { CategoriasModule } from '../categorias/categorias.module.js';
import { ProductosController } from './productos.controller.js';
import { ProductosService } from './productos.service.js';
import { ProductosRepository } from './productos.repository.js';

@Module({
  imports: [CategoriasModule],
  controllers: [ProductosController],
  providers: [ProductosService, ProductosRepository],
  exports: [ProductosService, ProductosRepository],
})
export class ProductosModule {}
