import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/decoradores.js';
import { Rol } from '../usuarios/rol.js';
import { CrearEntradaDto } from './dto/crear-entrada.dto.js';
import { ListarMovimientosQuery } from './dto/listar-movimientos.query.js';
import {
  InventarioService,
  type ResultadoEntrada,
} from './inventario.service.js';
import type { MovimientoInventario } from './movimiento-inventario.js';

@Controller('inventario')
@Roles(Rol.INVENTARIO)
export class InventarioController {
  constructor(private readonly servicio: InventarioService) {}

  @Post('entradas')
  registrarEntrada(@Body() dto: CrearEntradaDto): Promise<ResultadoEntrada> {
    return this.servicio.registrarEntrada(dto);
  }

  @Get('movimientos')
  listarMovimientos(
    @Query() query: ListarMovimientosQuery,
  ): Promise<MovimientoInventario[]> {
    return this.servicio.listarMovimientos(query);
  }
}
