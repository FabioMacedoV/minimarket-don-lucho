import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Rol } from '../auth/rol';
import { SesionService } from '../auth/sesion.service';
import { mensajeDeError } from '../core/errores';
import { formatearDia, hoyEnLima } from '../core/fechas';
import { Producto } from '../productos/producto';
import { ProductosService } from '../productos/productos.service';
import { ListadoVentas } from '../ventas/venta';
import { VentasService } from '../ventas/ventas.service';
import { GraficoBarrasHorizontales } from './graficos/grafico-barras-horizontales';
import { GraficoColumnas } from './graficos/grafico-columnas';
import { ReportesService } from './reportes.service';
import { ResumenVentas } from './resumen-ventas';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, GraficoColumnas, GraficoBarrasHorizontales],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class InicioPagina implements OnInit {
  private readonly productos = inject(ProductosService);
  private readonly ventas = inject(VentasService);
  private readonly sesion = inject(SesionService);
  private readonly reportes = inject(ReportesService);

  // Cada rol ve solo lo suyo: la API rechazaría el resto con 403.
  protected readonly veVentas = this.sesion.puede(Rol.VENTAS);
  protected readonly puedeReponer = this.sesion.puede(Rol.INVENTARIO);

  protected readonly dia = hoyEnLima();
  protected readonly diaFormateado = formatearDia(this.dia);

  protected readonly stockBajo = signal<readonly Producto[] | null>(null);
  protected readonly errorStockBajo = signal<string | null>(null);
  protected readonly ventasDeHoy = signal<ListadoVentas | null>(null);
  protected readonly errorVentas = signal<string | null>(null);
  /** Indicadores y gráficos de los últimos 14 días (solo quien ve ventas). */
  protected readonly resumen = signal<ResumenVentas | null>(null);
  protected readonly errorResumen = signal<string | null>(null);

  /** Guías del gráfico diario en soles redondeados ("S/ 120"). */
  protected readonly formatoSoles = (centimos: number) => `S/ ${Math.round(centimos / 100)}`;
  protected readonly formatoEntero = (valor: number) => String(Math.round(valor));

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.errorStockBajo.set(null);
    this.errorVentas.set(null);

    this.productos.listarStockBajo().subscribe({
      next: (lista) => this.stockBajo.set(lista),
      error: (e) => this.errorStockBajo.set(mensajeDeError(e, 'No se pudo consultar el stock')),
    });
    if (!this.veVentas) return;
    // Solo interesa el resumen del día, no la lista de ventas.
    this.ventas.listar({ desde: this.dia, hasta: this.dia, limite: 1 }).subscribe({
      next: (listado) => this.ventasDeHoy.set(listado),
      error: (e) => this.errorVentas.set(mensajeDeError(e, 'No se pudieron consultar las ventas')),
    });
    this.errorResumen.set(null);
    this.reportes.resumenVentas(14).subscribe({
      next: (resumen) => this.resumen.set(resumen),
      error: (e) =>
        this.errorResumen.set(mensajeDeError(e, 'No se pudieron cargar los indicadores de ventas')),
    });
  }
}
