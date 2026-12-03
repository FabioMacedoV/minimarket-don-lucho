import { Component, computed, input, signal } from '@angular/core';
import { Barra } from '../resumen-ventas';

/**
 * Gráfico de columnas (una sola serie) hecho con HTML y CSS, sin librerías.
 * - Barras finas con el extremo redondeado y apoyadas en la base.
 * - Una barra destacada (p. ej. hoy) en el tono más oscuro de la marca.
 * - Ayuda al pasar el mouse o enfocar con teclado, y vista de tabla accesible.
 */
@Component({
  selector: 'app-grafico-columnas',
  template: `
    <figure class="m-0" [attr.aria-label]="titulo()">
      <p class="h-5 text-xs text-slate-500" aria-live="polite" data-testid="ayuda-grafico">
        @if (activa(); as b) {
          <span class="font-medium text-slate-800">{{ b.etiqueta }}</span>
          · {{ b.texto }}{{ b.detalle ? ' · ' + b.detalle : '' }}
        } @else {
          {{ indicacion() }}
        }
      </p>

      <div class="relative mt-2 h-44">
        <!-- Guías horizontales recesivas: 0, mitad y máximo -->
        @for (guia of guias(); track guia.posicion) {
          <div
            class="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-200"
            [style.bottom.%]="guia.posicion"
          >
            <span class="absolute -top-2.5 right-0 bg-white pl-1 text-[0.65rem] text-slate-400">{{
              guia.texto
            }}</span>
          </div>
        }

        <div class="absolute inset-0 flex items-end gap-1 pr-14 sm:gap-1.5">
          @for (b of barras(); track b.etiqueta) {
            <button
              type="button"
              class="group relative flex h-full flex-1 items-end justify-center rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-marca-300"
              [attr.aria-label]="b.etiqueta + ': ' + b.texto + (b.detalle ? ', ' + b.detalle : '')"
              (mouseenter)="activa.set(b)"
              (mouseleave)="activa.set(null)"
              (focus)="activa.set(b)"
              (blur)="activa.set(null)"
            >
              <span
                class="block w-full max-w-7 rounded-t transition-colors"
                [class.bg-marca-800]="b.destacada"
                [class.bg-marca-400]="!b.destacada"
                [class.group-hover:bg-marca-600]="!b.destacada"
                [style.height.%]="altura(b)"
                [style.min-height.px]="b.valor > 0 ? 2 : 0"
              ></span>
            </button>
          }
        </div>
      </div>

      <div class="mt-1 flex gap-1 pr-14 sm:gap-1.5" aria-hidden="true">
        @for (b of barras(); track b.etiqueta; let i = $index) {
          <span
            class="flex-1 truncate text-center text-[0.65rem]"
            [class.font-semibold]="b.destacada"
            [class.text-slate-800]="b.destacada"
            [class.text-slate-400]="!b.destacada"
            >{{ mostrarEtiqueta(i) ? b.etiqueta : '' }}</span
          >
        }
      </div>

      <details class="mt-3 text-xs text-slate-500">
        <summary class="cursor-pointer select-none hover:text-marca-700">Ver como tabla</summary>
        <table class="tabla mt-2">
          <thead>
            <tr>
              <th scope="col">{{ encabezadoEtiqueta() }}</th>
              <th scope="col" class="numero">{{ encabezadoValor() }}</th>
              <th scope="col">Detalle</th>
            </tr>
          </thead>
          <tbody>
            @for (b of barras(); track b.etiqueta) {
              <tr>
                <td>{{ b.etiqueta }}</td>
                <td class="numero">{{ b.texto }}</td>
                <td>{{ b.detalle }}</td>
              </tr>
            }
          </tbody>
        </table>
      </details>
    </figure>
  `,
})
export class GraficoColumnas {
  readonly barras = input.required<readonly Barra[]>();
  readonly titulo = input.required<string>();
  /** Formatea los valores de las guías (p. ej. céntimos → "S/ 120"). */
  readonly formatoGuia = input<(valor: number) => string>((v) => String(v));
  readonly indicacion = input('Pasa el mouse sobre una barra para ver el detalle.');
  readonly encabezadoEtiqueta = input('Periodo');
  readonly encabezadoValor = input('Valor');
  /** Con muchas barras se rotula una de cada N para que no se encimen. */
  readonly cadaCuantas = input(1);

  protected readonly activa = signal<Barra | null>(null);

  private readonly maximo = computed(() => Math.max(0, ...this.barras().map((b) => b.valor)));

  protected readonly guias = computed(() => {
    const maximo = this.maximo();
    if (maximo === 0) return [{ posicion: 0, texto: this.formatoGuia()(0) }];
    return [0, 50, 100].map((posicion) => ({
      posicion,
      texto: this.formatoGuia()((maximo * posicion) / 100),
    }));
  });

  protected altura(barra: Barra): number {
    const maximo = this.maximo();
    return maximo === 0 ? 0 : (barra.valor / maximo) * 100;
  }

  /** Siempre se rotula la última barra (hoy) y, del resto, una de cada N contando hacia atrás. */
  protected mostrarEtiqueta(indice: number): boolean {
    const ultimo = this.barras().length - 1;
    return (ultimo - indice) % this.cadaCuantas() === 0;
  }
}
