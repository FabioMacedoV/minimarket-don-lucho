import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { mensajeDeError } from '../../core/errores';
import { SesionService } from '../sesion.service';

/** Solo se acepta volver a rutas internas (evita redirigir a otro sitio). */
function destinoSeguro(destino: string | null): string {
  return destino && /^\/(?!\/)/.test(destino) && !destino.startsWith('/login')
    ? destino
    : '/inicio';
}

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
})
export class LoginPagina {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly entrando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sesionExpirada = this.ruta.snapshot.queryParamMap.get('motivo') === 'expirada';

  protected readonly formulario = new FormGroup({
    usuario: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    clave: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected invalidoYTocado(campo: 'usuario' | 'clave'): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && control.touched;
  }

  protected entrar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.entrando.set(true);
    this.error.set(null);
    const { usuario, clave } = this.formulario.getRawValue();

    this.sesion.iniciarSesion(usuario, clave).subscribe({
      next: () => {
        this.entrando.set(false);
        void this.router.navigateByUrl(
          destinoSeguro(this.ruta.snapshot.queryParamMap.get('volverA')),
        );
      },
      error: (e) => {
        this.entrando.set(false);
        this.formulario.controls.clave.reset('');
        this.error.set(mensajeDeError(e, 'No se pudo iniciar sesión'));
      },
    });
  }
}
