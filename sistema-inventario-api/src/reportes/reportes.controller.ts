import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decoradores.js';
import { Rol } from '../usuarios/rol.js';
import { ResumenVentasQuery } from './dto/resumen-ventas.query.js';
import { ReportesService, type ResumenVentas } from './reportes.service.js';

/** Indicadores de ventas (`/api/reportes`): rol VENTAS y administrador. */
@Controller('reportes')
@Roles(Rol.VENTAS)
export class ReportesController {
  constructor(private readonly servicio: ReportesService) {}

  /** `GET /api/reportes/ventas?dias=14`: resumen para el panel de inicio. */
  @Get('ventas')
  resumenVentas(@Query() query: ResumenVentasQuery): Promise<ResumenVentas> {
    return this.servicio.resumenVentas(query.dias);
  }
}
