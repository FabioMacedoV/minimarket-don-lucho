import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/decoradores.js';
import type { Usuario } from '../usuarios/usuario.js';
import { Rol } from '../usuarios/rol.js';
import { ActualizarProductoDto } from './dto/actualizar-producto.dto.js';
import { CrearProductoDto } from './dto/crear-producto.dto.js';
import { ListarProductosQuery } from './dto/listar-productos.query.js';
import type { Producto } from './producto.js';
import { ProductosService } from './productos.service.js';

// Ver el catálogo lo puede hacer cualquier usuario con sesión (ventas lo necesita
// para vender); modificarlo es del rol de inventario.
@Controller('productos')
export class ProductosController {
  constructor(private readonly servicio: ProductosService) {}

  @Post()
  @Roles(Rol.INVENTARIO)
  crear(
    @Body() dto: CrearProductoDto,
    @UsuarioActual() usuario: Usuario,
  ): Promise<Producto> {
    return this.servicio.crear(dto, usuario.id!);
  }

  @Get()
  listar(@Query() query: ListarProductosQuery): Promise<Producto[]> {
    return this.servicio.listar(query);
  }

  // Debe ir antes de ':id' para que no se interprete "stock-bajo" como un id.
  @Get('stock-bajo')
  listarStockBajo(): Promise<Producto[]> {
    return this.servicio.listarStockBajo();
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number): Promise<Producto> {
    return this.servicio.obtener(id);
  }

  @Patch(':id')
  @Roles(Rol.INVENTARIO)
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarProductoDto,
  ): Promise<Producto> {
    return this.servicio.actualizar(id, dto);
  }

  @Patch(':id/desactivar')
  @Roles(Rol.INVENTARIO)
  desactivar(@Param('id', ParseIntPipe) id: number): Promise<Producto> {
    return this.servicio.desactivar(id);
  }

  @Patch(':id/activar')
  @Roles(Rol.INVENTARIO)
  activar(@Param('id', ParseIntPipe) id: number): Promise<Producto> {
    return this.servicio.activar(id);
  }
}
