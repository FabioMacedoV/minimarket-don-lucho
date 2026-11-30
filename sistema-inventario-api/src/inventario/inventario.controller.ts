import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Roles, UsuarioActual } from '../auth/decoradores.js';
import type { Usuario } from '../usuarios/usuario.js';
import { Rol } from '../usuarios/rol.js';
import { CrearEntradaDto } from './dto/crear-entrada.dto.js';
import { ListarMovimientosQuery } from './dto/listar-movimientos.query.js';
import {
  InventarioService,
  type ResultadoEntrada,
} from './inventario.service.js';
import type { MovimientoInventario } from './movimiento-inventario.js';

/** Rutas de inventario (`/api/inventario`), solo rol INVENTARIO (y administrador). */
@Controller('inventario')
@Roles(Rol.INVENTARIO)
export class InventarioController {
  constructor(private readonly servicio: InventarioService) {}

  @Post('entradas')
  registrarEntrada(
    @Body() dto: CrearEntradaDto,
    @UsuarioActual() usuario: Usuario,
  ): Promise<ResultadoEntrada> {
    return this.servicio.registrarEntrada(dto, usuario.id!);
  }

  @Get('movimientos')
  listarMovimientos(
    @Query() query: ListarMovimientosQuery,
  ): Promise<MovimientoInventario[]> {
    return this.servicio.listarMovimientos(query);
  }
}
