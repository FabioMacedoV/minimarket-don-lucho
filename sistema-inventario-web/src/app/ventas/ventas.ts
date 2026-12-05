import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { mensajeDeError } from '../core/errores';
import { Paginador } from '../core/paginacion';
import { PaginadorComponente } from '../core/paginador';
import { formatearFechaHora, hoyEnLima } from '../core/fechas';
import { ListadoVentas, Venta } from './venta';
import { VentasService } from './ventas.service';

@Component({
  selector: 'app-ventas',
  imports: [ReactiveFormsModule, PaginadorComponente],
  templateUrl: './ventas.html',
  styleUrl: './ventas.css',
})
export class VentasPagina implements OnInit {
  private readonly servicio = inject(VentasService);

  protected readonly formatearFechaHora = formatearFechaHora;

  protected readonly listado = signal<ListadoVentas | null>(null);
  private readonly ventasListadas = computed(() => this.listado()?.ventas ?? []);
  protected readonly paginacion = new Paginador(this.ventasListadas);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Ids de las ventas con el detalle desplegado. */
  protected readonly expandidas = signal<ReadonlySet<number>>(new Set());

  /** Por defecto se consulta el día de hoy (hora del negocio). */
  protected readonly filtros = new FormGroup({
    desde: new FormControl(hoyEnLima(), { nonNullable: true }),
    hasta: new FormControl(hoyEnLima(), { nonNullable: true }),
  });

  ngOnInit(): void {
    this.consultar();
  }

  protected consultar(): void {
    const { desde, hasta } = this.filtros.getRawValue();
    this.cargando.set(true);
    this.error.set(null);
    this.expandidas.set(new Set());
    this.servicio.listar({ desde: desde || undefined, hasta: hasta || undefined }).subscribe({
      next: (listado) => {
        this.listado.set(listado);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeDeError(e, 'No se pudieron consultar las ventas'));
        this.cargando.set(false);
      },
    });
  }

  protected verHoy(): void {
    this.filtros.setValue({ desde: hoyEnLima(), hasta: hoyEnLima() });
    this.consultar();
  }

  protected verTodas(): void {
    this.filtros.setValue({ desde: '', hasta: '' });
    this.consultar();
  }

  protected alternarDetalle(venta: Venta): void {
    this.expandidas.update((actuales) => {
      const nuevas = new Set(actuales);
      if (!nuevas.delete(venta.id)) nuevas.add(venta.id);
      return nuevas;
    });
  }
}
