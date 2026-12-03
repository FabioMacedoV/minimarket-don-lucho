import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { mensajeDeError } from '../core/errores';
import { Paginador } from '../core/paginacion';
import { PaginadorComponente } from '../core/paginador';
import { Categoria } from './categoria';
import { CategoriasService } from './categorias.service';

/** Pantalla de mantenimiento de categorías (rol INVENTARIO y administrador). */
@Component({
  selector: 'app-categorias',
  imports: [ReactiveFormsModule, PaginadorComponente],
  templateUrl: './categorias.html',
  styleUrl: './categorias.css',
})
export class CategoriasPagina implements OnInit {
  private readonly servicio = inject(CategoriasService);

  protected readonly categorias = signal<readonly Categoria[]>([]);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly errorAccion = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly incluirInactivas = signal(false);
  protected readonly paginacion = new Paginador(this.categorias);

  protected readonly formularioAbierto = signal(false);
  protected readonly editando = signal<Categoria | null>(null);
  protected readonly guardando = signal(false);
  protected readonly errorFormulario = signal<string | null>(null);

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
    descripcion: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(200)],
    }),
  });

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar(this.incluirInactivas()).subscribe({
      next: (lista) => {
        this.categorias.set(lista);
        this.cargando.set(false);
      },
      error: (e) => {
        this.errorCarga.set(mensajeDeError(e, 'No se pudieron cargar las categorías'));
        this.cargando.set(false);
      },
    });
  }

  protected alternarInactivas(incluir: boolean): void {
    this.incluirInactivas.set(incluir);
    this.cargar();
  }

  protected nueva(): void {
    this.editando.set(null);
    this.abrirFormulario({ nombre: '', descripcion: '' });
  }

  protected editar(categoria: Categoria): void {
    this.editando.set(categoria);
    this.abrirFormulario({ nombre: categoria.nombre, descripcion: categoria.descripcion ?? '' });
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
    const { nombre, descripcion } = this.formulario.getRawValue();
    const editada = this.editando();
    const texto = descripcion.trim();
    this.guardando.set(true);
    this.errorFormulario.set(null);

    const operacion = editada
      ? this.servicio.actualizar(editada.id, { nombre, descripcion: texto || null })
      : this.servicio.crear(texto ? { nombre, descripcion: texto } : { nombre });

    operacion.subscribe({
      next: (categoria) => {
        this.guardando.set(false);
        this.formularioAbierto.set(false);
        this.editando.set(null);
        this.mensaje.set(`Categoría "${categoria.nombre}" ${editada ? 'actualizada' : 'creada'}.`);
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorFormulario.set(mensajeDeError(e, 'No se pudo guardar la categoría'));
      },
    });
  }

  protected cambiarEstado(categoria: Categoria): void {
    this.errorAccion.set(null);
    this.mensaje.set(null);
    const operacion = categoria.activo
      ? this.servicio.desactivar(categoria.id)
      : this.servicio.activar(categoria.id);
    operacion.subscribe({
      next: (actualizada) => {
        this.mensaje.set(
          `Categoría "${actualizada.nombre}" ${actualizada.activo ? 'activada' : 'desactivada'}.`,
        );
        this.cargar();
      },
      error: (e) => this.errorAccion.set(mensajeDeError(e, 'No se pudo cambiar el estado')),
    });
  }

  protected invalidoYTocado(campo: 'nombre' | 'descripcion'): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  private abrirFormulario(valores: { nombre: string; descripcion: string }): void {
    this.errorFormulario.set(null);
    this.mensaje.set(null);
    this.formulario.reset(valores);
    this.formularioAbierto.set(true);
  }
}
