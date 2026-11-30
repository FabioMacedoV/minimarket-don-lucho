import { Component, input } from '@angular/core';
import { Paginador, TAMANOS_PAGINA } from './paginacion';

/** Pie de tabla con el conteo de registros y los controles de paginación. */
@Component({
  selector: 'app-paginador',
  template: `
    @let p = paginador();
    @if (p.total() > 0) {
      <div
        class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm text-slate-600"
        data-testid="paginador"
      >
        <p>
          Mostrando
          <span class="font-medium text-slate-800">{{ p.desde() }}–{{ p.hasta() }}</span> de
          <span class="font-medium text-slate-800">{{ p.total() }}</span> {{ nombre() }}
        </p>

        @if (p.necesitaControles()) {
          <div class="flex flex-wrap items-center gap-3">
            <label class="flex items-center gap-2">
              <span class="text-slate-500">Por página</span>
              <select
                #tamano
                class="campo w-auto py-1"
                [value]="'' + p.tamano()"
                (change)="p.cambiarTamano(+tamano.value)"
                aria-label="Registros por página"
              >
                @for (t of tamanos; track t) {
                  <option [value]="'' + t">{{ t }}</option>
                }
              </select>
            </label>

            <nav class="flex items-center gap-1" aria-label="Paginación">
              <button
                type="button"
                class="boton-pagina"
                [disabled]="p.pagina() === 1"
                (click)="p.anterior()"
                aria-label="Página anterior"
              >
                ‹
              </button>
              @for (n of p.botones(); track $index) {
                @if (n === null) {
                  <span class="px-1 text-slate-400">…</span>
                } @else {
                  <button
                    type="button"
                    class="boton-pagina"
                    [class.boton-pagina-activo]="n === p.pagina()"
                    [attr.aria-current]="n === p.pagina() ? 'page' : null"
                    [attr.aria-label]="'Página ' + n"
                    (click)="p.irA(n)"
                  >
                    {{ n }}
                  </button>
                }
              }
              <button
                type="button"
                class="boton-pagina"
                [disabled]="p.pagina() === p.totalPaginas()"
                (click)="p.siguiente()"
                aria-label="Página siguiente"
              >
                ›
              </button>
            </nav>
          </div>
        }
      </div>
    }
  `,
})
export class PaginadorComponente {
  /** Paginador que controla la lista. */
  readonly paginador = input.required<Paginador<unknown>>();
  /** Cómo se llaman los registros en plural («productos», «ventas»…). */
  readonly nombre = input('registros');

  protected readonly tamanos = TAMANOS_PAGINA;
}
