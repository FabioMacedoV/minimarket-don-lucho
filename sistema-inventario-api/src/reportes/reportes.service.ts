import { Injectable } from '@nestjs/common';
import { aCentimos, deCentimos } from '../common/dinero.js';
import { DIAS_RESUMEN_POR_DEFECTO } from './dto/resumen-ventas.query.js';
import {
  ReportesRepository,
  type FilaProductoVendido,
  type FilaVentasCategoria,
  type FilaVentasDia,
} from './reportes.repository.js';

/** Totales de un día. */
export interface TotalesDia {
  cantidadVentas: number;
  total: string;
}

/** Respuesta de `GET /api/reportes/ventas`: lo que necesita el panel de inicio. */
export interface ResumenVentas {
  dias: number;
  desde: string;
  hasta: string;
  hoy: TotalesDia;
  ayer: TotalesDia;
  /** Del período completo. */
  cantidadVentas: number;
  totalVendido: string;
  /** Total vendido / cantidad de ventas del período ("0.00" si no hubo ventas). */
  ticketPromedio: string;
  porDia: { dia: string; cantidadVentas: number; total: string }[];
  /** Hora local 0–23 con la cantidad de ventas; incluye las horas sin ventas entre la primera y la última. */
  porHora: { hora: number; cantidadVentas: number }[];
  productosMasVendidos: FilaProductoVendido[];
  porCategoria: FilaVentasCategoria[];
}

/** Indicadores de ventas para el panel de inicio (solo lectura). */
@Injectable()
export class ReportesService {
  constructor(private readonly repositorio: ReportesRepository) {}

  /**
   * Arma el resumen de ventas de los últimos `dias` días (incluido hoy).
   * Los importes se suman en céntimos enteros, nunca con decimales flotantes.
   * @param dias Días del período (7 a 90; 14 por defecto).
   */
  async resumenVentas(dias = DIAS_RESUMEN_POR_DEFECTO): Promise<ResumenVentas> {
    const [porDia, porHora, productosMasVendidos, porCategoria] =
      await Promise.all([
        this.repositorio.ventasPorDia(dias),
        this.repositorio.ventasPorHora(dias),
        this.repositorio.productosMasVendidos(dias),
        this.repositorio.ventasPorCategoria(dias),
      ]);

    const cantidadVentas = porDia.reduce((suma, d) => suma + d.cantidad, 0);
    const totalCentimos = porDia.reduce(
      (suma, d) =>
        suma + aCentimos(d.total, 'El total', Number.MAX_SAFE_INTEGER),
      0,
    );
    const ticket =
      cantidadVentas === 0 ? 0 : Math.round(totalCentimos / cantidadVentas);

    return {
      dias,
      desde: porDia[0]?.dia ?? '',
      hasta: porDia.at(-1)?.dia ?? '',
      hoy: ReportesService.totales(porDia.at(-1)),
      ayer: ReportesService.totales(porDia.at(-2)),
      cantidadVentas,
      totalVendido: deCentimos(totalCentimos),
      ticketPromedio: deCentimos(ticket),
      porDia: porDia.map((d) => ({
        dia: d.dia,
        cantidadVentas: d.cantidad,
        total: d.total,
      })),
      porHora: ReportesService.completarHoras(porHora),
      productosMasVendidos,
      porCategoria,
    };
  }

  private static totales(fila: FilaVentasDia | undefined): TotalesDia {
    return {
      cantidadVentas: fila?.cantidad ?? 0,
      total: fila?.total ?? '0.00',
    };
  }

  /** Rellena con 0 las horas sin ventas entre la primera y la última hora con ventas. */
  private static completarHoras(
    filas: { hora: number; cantidad: number }[],
  ): { hora: number; cantidadVentas: number }[] {
    if (filas.length === 0) return [];
    const primera = filas[0].hora;
    const ultima = filas.at(-1)!.hora;
    return Array.from({ length: ultima - primera + 1 }, (_, i) => {
      const hora = primera + i;
      return {
        hora,
        cantidadVentas: filas.find((f) => f.hora === hora)?.cantidad ?? 0,
      };
    });
  }
}
