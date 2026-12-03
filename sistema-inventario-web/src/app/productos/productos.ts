import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Rol } from '../auth/rol';
import { Categoria } from '../categorias/categoria';
import { CategoriasService } from '../categorias/categorias.service';
import { SesionService } from '../auth/sesion.service';
import { validarCodigoProducto } from '../core/codigo-barras';
import { mensajeDeError } from '../core/errores';
import { Paginador } from '../core/paginacion';
import { PaginadorComponente } from '../core/paginador';
import { Producto } from './producto';
import { ProductosService } from './productos.service';

const PATRON_PRECIO = /^\d+(\.\d{1,2})?$/;
const PATRON_ENTERO = /^\d+$/;

@Component({
  selector: 'app-productos',
  imports: [ReactiveFormsModule, PaginadorComponente],
  templateUrl: './productos.html',
  styleUrl: './productos.css',
})
export class ProductosPagina implements OnInit {
  private readonly servicio = inject(ProductosService);
  private readonly servicioCategorias = inject(CategoriasService);

  /** Todos ven el catálogo; solo el rol de inventario (y el administrador) lo modifica. */
  protected readonly puedeModificar = inject(SesionService).puede(Rol.INVENTARIO);

  protected readonly productos = signal<readonly Producto[]>([]);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly errorAccion = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  protected readonly busqueda = signal('');
  protected readonly incluirInactivos = signal(false);
  /** Filtro de categoría en pantalla: '' = todas, 'sin' = sin categoría, o el nombre. */
  protected readonly filtroCategoria = signal('');
  /** Categorías activas para el formulario; se piden al abrirlo por primera vez. */
  protected readonly categoriasAsignables = signal<readonly Categoria[] | null>(null);

  protected readonly formularioAbierto = signal(false);
  protected readonly editando = signal<Producto | null>(null);
  protected readonly guardando = signal(false);
  protected readonly errorFormulario = signal<string | null>(null);

  /** Nombres de las categorías presentes en el listado, para el filtro. */
  protected readonly categoriasDelListado = computed(() =>
    [
      ...new Set(
        this.productos()
          .map((p) => p.categoria)
          .filter((c): c is string => !!c),
      ),
    ].sort(),
  );

  /** La búsqueda y el filtro se aplican en pantalla: el catálogo de un minimarket es pequeño. */
  protected readonly visibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    const categoria = this.filtroCategoria();
    return this.productos().filter((p) => {
      const coincideTexto =
        !texto || p.codigo.toLowerCase().includes(texto) || p.nombre.toLowerCase().includes(texto);
      const coincideCategoria =
        categoria === '' ||
        (categoria === 'sin' ? p.categoria === null : p.categoria === categoria);
      return coincideTexto && coincideCategoria;
    });
  });

  /** Páginas de la lista ya filtrada. */
  protected readonly paginacion = new Paginador(this.visibles);

  protected readonly formulario = new FormGroup({
    /** Código de barras escaneado o escrito; vacío = el sistema genera uno interno. */
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(30), validarCodigoProducto],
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
    /** '' = sin categoría; si no, el id como texto (valor del <select>). */
    idCategoria: new FormControl('', { nonNullable: true }),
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
    this.formulario.reset({
      codigo: '',
      nombre: '',
      precio: null,
      stockMinimo: 0,
      idCategoria: '',
    });
    this.cargarCategoriasAsignables();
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
      idCategoria: producto.idCategoria === null ? '' : String(producto.idCategoria),
    });
    this.cargarCategoriasAsignables();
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
    const {
      codigo,
      nombre,
      precio,
      stockMinimo,
      idCategoria: categoriaElegida,
    } = this.formulario.getRawValue();
    const idCategoria = categoriaElegida === '' ? null : Number(categoriaElegida);
    const editado = this.editando();
    this.guardando.set(true);
    this.errorFormulario.set(null);

    const operacion = editado
      ? this.servicio.actualizar(editado.id, {
          nombre,
          precio: precio!,
          stockMinimo: stockMinimo!,
          idCategoria,
        })
      : this.servicio.crear({
          ...(codigo.trim() === '' ? {} : { codigo: codigo.trim() }),
          nombre,
          precio: precio!,
          stockMinimo: stockMinimo!,
          ...(idCategoria === null ? {} : { idCategoria }),
        });

    operacion.subscribe({
      next: (producto) => {
        this.guardando.set(false);
        this.formularioAbierto.set(false);
        this.editando.set(null);
        this.mensaje.set(
          editado
            ? `Producto "${producto.nombre}" actualizado.`
            : `Producto "${producto.nombre}" creado con el código ${producto.codigo}. Registra su entrada en Inventario para darle stock.`,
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

  /** Pide una sola vez las categorías activas para el desplegable del formulario. */
  private cargarCategoriasAsignables(): void {
    if (this.categoriasAsignables() !== null) return;
    this.servicioCategorias.listar().subscribe({
      next: (lista) => this.categoriasAsignables.set(lista.filter((c) => c.esAsignable())),
      // Sin categorías el producto se puede guardar igual ("Sin categoría").
      error: () => this.categoriasAsignables.set([]),
    });
  }

  /**
   * El lector de código de barras «teclea» el número y pulsa Enter: en vez de enviar
   * el formulario a medio llenar, se pasa al campo Nombre.
   */
  protected codigoEscaneado(evento: Event): void {
    evento.preventDefault();
    document.getElementById('nombre')?.focus();
  }

  protected invalidoYTocado(campo: 'codigo' | 'nombre' | 'precio' | 'stockMinimo'): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }
}
