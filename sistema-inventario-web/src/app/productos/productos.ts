import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Rol } from '../auth/rol';
import { SesionService } from '../auth/sesion.service';
import { mensajeDeError } from '../core/errores';
import { Producto } from './producto';
import { ProductosService } from './productos.service';

const PATRON_PRECIO = /^\d+(\.\d{1,2})?$/;
const PATRON_ENTERO = /^\d+$/;

@Component({
  selector: 'app-productos',
  imports: [ReactiveFormsModule],
  templateUrl: './productos.html',
  styleUrl: './productos.css',
})
export class ProductosPagina implements OnInit {
  private readonly servicio = inject(ProductosService);

  /** Todos ven el catálogo; solo el rol de inventario (y el administrador) lo modifica. */
  protected readonly puedeModificar = inject(SesionService).puede(Rol.INVENTARIO);

  protected readonly productos = signal<readonly Producto[]>([]);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly errorAccion = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  protected readonly busqueda = signal('');
  protected readonly incluirInactivos = signal(false);

  protected readonly formularioAbierto = signal(false);
  protected readonly editando = signal<Producto | null>(null);
  protected readonly guardando = signal(false);
  protected readonly errorFormulario = signal<string | null>(null);

  /** La búsqueda filtra en pantalla: el catálogo de una bodega es pequeño. */
  protected readonly visibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    if (!texto) return this.productos();
    return this.productos().filter(
      (p) => p.codigo.toLowerCase().includes(texto) || p.nombre.toLowerCase().includes(texto),
    );
  });

  protected readonly formulario = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(30)],
    }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    precio: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0),
      Validators.pattern(PATRON_PRECIO),
    ]),
    stockMinimo: new FormControl<number | null>(0, [
      Validators.required,
      Validators.min(0),
      Validators.pattern(PATRON_ENTERO),
    ]),
  });

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar({ incluirInactivos: this.incluirInactivos() }).subscribe({
      next: (lista) => {
        this.productos.set(lista);
        this.cargando.set(false);
      },
      error: (e) => {
        this.errorCarga.set(mensajeDeError(e, 'No se pudieron cargar los productos'));
        this.cargando.set(false);
      },
    });
  }

  protected alternarInactivos(incluir: boolean): void {
    this.incluirInactivos.set(incluir);
    this.cargar();
  }

  protected nuevo(): void {
    this.editando.set(null);
    this.errorFormulario.set(null);
    this.mensaje.set(null);
    this.formulario.reset({ codigo: '', nombre: '', precio: null, stockMinimo: 0 });
    this.formulario.controls.codigo.enable();
    this.formularioAbierto.set(true);
  }

  protected editar(producto: Producto): void {
    this.editando.set(producto);
    this.errorFormulario.set(null);
    this.mensaje.set(null);
    this.formulario.reset({
      codigo: producto.codigo,
      nombre: producto.nombre,
      precio: Number(producto.precio),
      stockMinimo: producto.stockMinimo,
    });
    // El código identifica al producto y no se modifica.
    this.formulario.controls.codigo.disable();
    this.formularioAbierto.set(true);
  }

  protected cancelar(): void {
    this.formularioAbierto.set(false);
    this.editando.set(null);
    this.errorFormulario.set(null);
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { codigo, nombre, precio, stockMinimo } = this.formulario.getRawValue();
    const editado = this.editando();
    this.guardando.set(true);
    this.errorFormulario.set(null);

    const operacion = editado
      ? this.servicio.actualizar(editado.id, {
          nombre,
          precio: precio!,
          stockMinimo: stockMinimo!,
        })
      : this.servicio.crear({ codigo, nombre, precio: precio!, stockMinimo: stockMinimo! });

    operacion.subscribe({
      next: (producto) => {
        this.guardando.set(false);
        this.formularioAbierto.set(false);
        this.editando.set(null);
        this.mensaje.set(
          editado
            ? `Producto "${producto.nombre}" actualizado.`
            : `Producto "${producto.nombre}" creado. Registra su entrada en Inventario para darle stock.`,
        );
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorFormulario.set(mensajeDeError(e, 'No se pudo guardar el producto'));
      },
    });
  }

  protected cambiarEstado(producto: Producto): void {
    this.errorAccion.set(null);
    this.mensaje.set(null);
    const operacion = producto.activo
      ? this.servicio.desactivar(producto.id)
      : this.servicio.activar(producto.id);
    operacion.subscribe({
      next: (actualizado) => {
        this.mensaje.set(
          `Producto "${actualizado.nombre}" ${actualizado.activo ? 'activado' : 'desactivado'}.`,
        );
        this.cargar();
      },
      error: (e) => this.errorAccion.set(mensajeDeError(e, 'No se pudo cambiar el estado')),
    });
  }

  protected invalidoYTocado(campo: 'codigo' | 'nombre' | 'precio' | 'stockMinimo'): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }
}
