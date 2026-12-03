import { aCentimos, formatearSoles } from '../core/dinero';

/** Forma JSON de `GET /api/reportes/ventas`. */
export interface ResumenVentasApi {
  dias: number;
  desde: string;
  hasta: string;
  hoy: { cantidadVentas: number; total: string };
  ayer: { cantidadVentas: number; total: string };
  cantidadVentas: number;
  totalVendido: string;
  ticketPromedio: string;
  porDia: { dia: string; cantidadVentas: number; total: string }[];
  porHora: { hora: number; cantidadVentas: number }[];
  productosMasVendidos: {
    id: number;
    codigo: string;
    nombre: string;
    unidades: number;
    total: string;
  }[];
  porCategoria: { categoria: string; unidades: number; total: string }[];
}

/** Barra genérica que dibujan los gráficos del inicio. */
export interface Barra {
  /** Texto del eje o de la fila (corto). */
  etiqueta: string;
  /** Magnitud que define el tamaño de la barra. */
  valor: number;
  /** Valor legible que se muestra al lado o en la ayuda (“S/ 245.30”). */
  texto: string;
  /** Detalle para la ayuda emergente y la vista de tabla. */
  detalle?: string;
  /** Resalta la barra (p. ej. el día de hoy). */
  destacada?: boolean;
}

const DIAS_SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** "2026-11-30" → "Lun 30" (el día ya viene en hora de Lima: se lee sin zona horaria). */
function diaCorto(dia: string): string {
  const [anio, mes, d] = dia.split('-').map(Number);
  const semana = new Date(Date.UTC(anio!, mes! - 1, d!)).getUTCDay();
  return `${DIAS_SEMANA[semana]} ${d}`;
}

/** Resumen de ventas del período para el panel de inicio, listo para graficar. */
export class ResumenVentas {
  private constructor(private readonly datos: ResumenVentasApi) {}

  static desdeApi(datos: ResumenVentasApi): ResumenVentas {
    return new ResumenVentas(datos);
  }

  get dias(): number {
    return this.datos.dias;
  }

  get cantidadVentas(): number {
    return this.datos.cantidadVentas;
  }

  get totalFormateado(): string {
    return formatearSoles(aCentimos(this.datos.totalVendido));
  }

  get ticketPromedioFormateado(): string {
    return formatearSoles(aCentimos(this.datos.ticketPromedio));
  }

  get hayVentas(): boolean {
    return this.datos.cantidadVentas > 0;
  }

  /**
   * Variación del total de hoy frente a ayer, en % entero; `null` si ayer no hubo ventas
   * (no se puede calcular un porcentaje sobre cero).
   */
  get variacionVsAyer(): number | null {
    const ayer = aCentimos(this.datos.ayer.total);
    if (ayer === 0) return null;
    return Math.round(((aCentimos(this.datos.hoy.total) - ayer) / ayer) * 100);
  }

  /** Una barra por día; la de hoy, destacada. */
  get barrasPorDia(): Barra[] {
    const ultimo = this.datos.porDia.length - 1;
    return this.datos.porDia.map((d, i) => {
      const centimos = aCentimos(d.total);
      return {
        etiqueta: i === ultimo ? 'Hoy' : diaCorto(d.dia),
        valor: centimos,
        texto: formatearSoles(centimos),
        detalle: `${d.cantidadVentas} ${d.cantidadVentas === 1 ? 'venta' : 'ventas'}`,
        destacada: i === ultimo,
      };
    });
  }

  /** Productos más vendidos por unidades. */
  get barrasProductos(): Barra[] {
    return this.datos.productosMasVendidos.map((p) => ({
      etiqueta: p.nombre,
      valor: p.unidades,
      texto: `${p.unidades} u.`,
      detalle: formatearSoles(aCentimos(p.total)),
    }));
  }

  /** Importe vendido por categoría, con su participación sobre el total. */
  get barrasCategorias(): Barra[] {
    const total = this.datos.porCategoria.reduce((s, c) => s + aCentimos(c.total), 0);
    return this.datos.porCategoria.map((c) => {
      const centimos = aCentimos(c.total);
      return {
        etiqueta: c.categoria,
        valor: centimos,
        texto: formatearSoles(centimos),
        detalle: total === 0 ? '' : `${Math.round((centimos / total) * 100)}% del total`,
      };
    });
  }

  /** Cantidad de ventas por hora del día (hora de Lima). */
  get barrasPorHora(): Barra[] {
    const maximo = Math.max(0, ...this.datos.porHora.map((h) => h.cantidadVentas));
    return this.datos.porHora.map((h) => ({
      etiqueta: `${h.hora}h`,
      valor: h.cantidadVentas,
      texto: `${h.cantidadVentas} ${h.cantidadVentas === 1 ? 'venta' : 'ventas'}`,
      detalle: `de ${String(h.hora).padStart(2, '0')}:00 a ${String(h.hora).padStart(2, '0')}:59`,
      destacada: maximo > 0 && h.cantidadVentas === maximo,
    }));
  }
}
