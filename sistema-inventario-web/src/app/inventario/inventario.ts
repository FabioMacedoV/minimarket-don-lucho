import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { mensajeDeError } from '../core/errores';
import { Paginador } from '../core/paginacion';
import { PaginadorComponente } from '../core/paginador';
import { formatearFechaHora } from '../core/fechas';
import { Producto } from '../productos/producto';
import { ProductosService } from '../productos/productos.service';
import { FiltroMovimientos, InventarioService } from './inventario.service';
import { MovimientoInventario, TipoMovimiento } from './movimiento-inventario';

@Component({
  selector: 'app-inventario',
  imports: [ReactiveFormsModule, PaginadorComponente],
  templateUrl: './inventario.html',
  styleUrl: './inventario.css',
})
export class InventarioPagina implements OnInit {
  private readonly inventario = inject(InventarioService);
  private readonly catalogo = inject(ProductosService);

  protected readonly formatearFechaHora = formatearFechaHora;

  /** Solo productos activos: no se pueden registrar entradas a uno desactivado. */
  protected readonly productos = signal<readonly Producto[]>([]);
  protected readonly errorProductos = signal<string | null>(null);
  protected readonly movimientos = signal<readonly MovimientoInventario[]>([]);
  protected readonly paginacion = new Paginador(this.movimientos);
  protected readonly cargandoMovimientos = signal(false);
  protected readonly errorMovimientos = signal<string | null>(null);

  protected readonly registrando = signal(false);
  protected readonly errorEntrada = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  protected readonly entrada = new FormGroup({
    productoId: new FormControl<number | null>(null, [Validators.required]),
    cantidad: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.pattern(/^\d+$/),
    ]),
  });

  protected readonly filtros = new FormGroup({
    productoId: new FormControl('', { nonNullable: true }),
    tipo: new FormControl<'' | TipoMovimiento>('', { nonNullable: true }),
    desde: new FormControl('', { nonNullable: true }),
    hasta: new FormControl('', { nonNullable: true }),
  });

  /** Producto seleccionado en el formulario de entrada (el valor del formulario no es un signal). */
  protected productoElegido(): Producto | null {
    const id = this.entrada.controls.productoId.value;
    return this.productos().find((p) => p.id === id) ?? null;
  }

  ngOnInit(): void {
    this.cargarProductos();
    this.cargarMovimientos();
  }

  protected cargarProductos(): void {
    this.errorProductos.set(null);
    this.catalogo.listar().subscribe({
      next: (lista) => this.productos.set(lista),
      error: (e) =>
        this.errorProductos.set(mensajeDeError(e, 'No se pudieron cargar los productos')),
    });
  }

  protected cargarMovimientos(): void {
    const { productoId, tipo, desde, hasta } = this.filtros.getRawValue();
    const filtro: FiltroMovimientos = {};
    if (productoId) filtro.productoId = Number(productoId);
    if (tipo) filtro.tipo = tipo;
    if (desde) filtro.desde = desde;
    if (hasta) filtro.hasta = hasta;

    this.cargandoMovimientos.set(true);
    this.errorMovimientos.set(null);
    this.inventario.listarMovimientos(filtro).subscribe({
      next: (lista) => {
        this.movimientos.set(lista);
        this.cargandoMovimientos.set(false);
      },
      error: (e) => {
        this.errorMovimientos.set(mensajeDeError(e, 'No se pudo cargar el historial'));
        this.cargandoMovimientos.set(false);
      },
    });
  }

  protected limpiarFiltros(): void {
    this.filtros.reset({ productoId: '', tipo: '', desde: '', hasta: '' });
    this.cargarMovimientos();
  }

  protected registrarEntrada(): void {
    if (this.entrada.invalid) {
      this.entrada.markAllAsTouched();
      return;
    }
    const { productoId, cantidad } = this.entrada.getRawValue();
    this.registrando.set(true);
    this.errorEntrada.set(null);
    this.mensaje.set(null);

    this.inventario.registrarEntrada({ productoId: productoId!, cantidad: cantidad! }).subscribe({
      next: ({ movimiento, producto }) => {
        this.registrando.set(false);
        this.mensaje.set(
          `Entrada registrada: ${producto.etiqueta}, +${movimiento.cantidad}. Stock actual: ${producto.stock}.`,
        );
        this.entrada.reset({ productoId: null, cantidad: null });
        this.cargarProductos();
        this.cargarMovimientos();
      },
      error: (e) => {
        this.registrando.set(false);
        this.errorEntrada.set(mensajeDeError(e, 'No se pudo registrar la entrada'));
      },
    });
  }

  protected invalidoYTocado(campo: 'productoId' | 'cantidad'): boolean {
    const control = this.entrada.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }
}
