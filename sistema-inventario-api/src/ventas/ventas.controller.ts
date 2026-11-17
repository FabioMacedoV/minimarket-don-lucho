import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/decoradores.js';
import type { Usuario } from '../usuarios/usuario.js';
import { Rol } from '../usuarios/rol.js';
import { CrearVentaDto } from './dto/crear-venta.dto.js';
import { ListarVentasQuery } from './dto/listar-ventas.query.js';
import type { Venta } from './venta.js';
import { VentasService, type ListadoVentas } from './ventas.service.js';

/** Rutas de ventas (`/api/ventas`), solo rol VENTAS (y administrador). */
@Controller('ventas')
@Roles(Rol.VENTAS)
export class VentasController {
  constructor(private readonly servicio: VentasService) {}

  @Post()
  registrar(
    @Body() dto: CrearVentaDto,
    @UsuarioActual() usuario: Usuario,
  ): Promise<Venta> {
    return this.servicio.registrar(dto, usuario.id!);
  }

  @Get()
  listar(@Query() query: ListarVentasQuery): Promise<ListadoVentas> {
    return this.servicio.listar(query);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number): Promise<Venta> {
    return this.servicio.obtener(id);
  }
}
