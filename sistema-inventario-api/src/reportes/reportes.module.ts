import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller.js';
import { ReportesRepository } from './reportes.repository.js';
import { ReportesService } from './reportes.service.js';

/** Reportes de solo lectura para el panel de inicio. */
@Module({
  controllers: [ReportesController],
  providers: [ReportesService, ReportesRepository],
})
export class ReportesModule {}
