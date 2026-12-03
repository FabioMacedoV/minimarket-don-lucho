import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ETIQUETAS_ROL, ROLES, Rol } from '../auth/rol';
import { SesionService } from '../auth/sesion.service';
import { Usuario } from '../auth/usuario';
import { mensajeDeError } from '../core/errores';
import { Paginador } from '../core/paginacion';
import { PaginadorComponente } from '../core/paginador';
import { UsuariosService } from './usuarios.service';

const CLAVE_MINIMA = 8;
const PATRON_USUARIO = /^[a-zA-Z0-9._-]{3,30}$/;

@Component({
  selector: 'app-usuarios',
  imports: [ReactiveFormsModule, PaginadorComponente],
  templateUrl: './usuarios.html',
})
export class UsuariosPagina implements OnInit {
  private readonly servicio = inject(UsuariosService);
  private readonly sesion = inject(SesionService);

  protected readonly roles = ROLES;
  protected readonly etiquetas = ETIQUETAS_ROL;

  protected readonly usuarios = signal<readonly Usuario[]>([]);
  protected readonly paginacion = new Paginador(this.usuarios);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly errorAccion = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  protected readonly formularioAbierto = signal(false);
  protected readonly guardando = signal(false);
  protected readonly errorFormulario = signal<string | null>(null);

  /** Cuenta a la que se le está escribiendo una contraseña nueva. */
  protected readonly restableciendo = signal<Usuario | null>(null);
  protected readonly errorClave = signal<string | null>(null);
  protected readonly claveNueva = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.minLength(CLAVE_MINIMA),
      Validators.maxLength(128),
    ],
  });

  protected readonly formulario = new FormGroup({
    nombreUsuario: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_USUARIO)],
    }),
    nombreCompleto: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    rol: new FormControl<Rol>(Rol.VENTAS, { nonNullable: true }),
    clave: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(CLAVE_MINIMA),
        Validators.maxLength(128),
      ],
    }),
  });

  ngOnInit(): void {
    this.cargar();
  }

  protected esYo(usuario: Usuario): boolean {
    return this.sesion.usuario()?.id === usuario.id;
  }

  protected invalidoYTocado(campo: 'nombreUsuario' | 'nombreCompleto' | 'clave'): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && control.touched;
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar().subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        this.cargando.set(false);
      },
      error: (e) => {
        this.errorCarga.set(mensajeDeError(e, 'No se pudieron cargar los usuarios'));
        this.cargando.set(false);
      },
    });
  }

  protected nuevo(): void {
    this.formulario.reset({ nombreUsuario: '', nombreCompleto: '', rol: Rol.VENTAS, clave: '' });
    this.errorFormulario.set(null);
    this.formularioAbierto.set(true);
  }

  protected cancelar(): void {
    this.formularioAbierto.set(false);
  }

  protected crear(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.errorFormulario.set(null);
    this.servicio.crear(this.formulario.getRawValue()).subscribe({
      next: (creado) => {
        this.guardando.set(false);
        this.formularioAbierto.set(false);
        this.avisar(`Usuario «${creado.nombreUsuario}» creado.`);
        this.cargar();
      },
      error: (e) => {
        this.guardando.set(false);
        this.errorFormulario.set(mensajeDeError(e, 'No se pudo crear el usuario'));
      },
    });
  }

  protected cambiarEstado(usuario: Usuario): void {
    const accion = usuario.activo
      ? this.servicio.desactivar(usuario.id)
      : this.servicio.activar(usuario.id);
    this.errorAccion.set(null);
    accion.subscribe({
      next: (actualizado) => {
        this.avisar(
          `Usuario «${actualizado.nombreUsuario}» ${actualizado.activo ? 'activado' : 'desactivado'}.`,
        );
        this.cargar();
      },
      error: (e) => this.errorAccion.set(mensajeDeError(e, 'No se pudo cambiar el estado')),
    });
  }

  protected abrirRestablecer(usuario: Usuario): void {
    this.claveNueva.reset('');
    this.errorClave.set(null);
    this.restableciendo.set(usuario);
  }

  protected cancelarRestablecer(): void {
    this.restableciendo.set(null);
  }

  protected restablecer(): void {
    const usuario = this.restableciendo();
    if (!usuario) return;
    if (this.claveNueva.invalid) {
      this.claveNueva.markAsTouched();
      return;
    }
    this.errorClave.set(null);
    this.servicio.restablecerClave(usuario.id, this.claveNueva.value).subscribe({
      next: () => {
        this.restableciendo.set(null);
        this.avisar(`Contraseña de «${usuario.nombreUsuario}» actualizada.`);
      },
      error: (e) => this.errorClave.set(mensajeDeError(e, 'No se pudo cambiar la contraseña')),
    });
  }

  private avisar(texto: string): void {
    this.mensaje.set(texto);
  }
}
