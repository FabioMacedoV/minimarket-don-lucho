import { Component, computed, input } from '@angular/core';
import { Barra } from '../resumen-ventas';

/**
 * Ranking en barras horizontales (una serie): el nombre arriba, la barra y el valor
 * rotulado al lado, así no hace falta leyenda ni pasar el mouse.
 */
@Component({
  selector: 'app-grafico-barras-horizontales',
  template: `
    @if (barras().length === 0) {
      <p class="mt-2 text-sm text-slate-500">{{ vacio() }}</p>
    } @else {
      <ol class="mt-2 space-y-3" [attr.aria-label]="titulo()">
        @for (b of barras(); track b.etiqueta; let i = $index) {
          <li>
            <div class="flex items-baseline justify-between gap-3 text-sm">
              <span class="min-w-0 truncate text-slate-700">
                @if (numerada()) {
                  <span class="mr-1 tabular-nums text-slate-400">{{ i + 1 }}.</span>
                }
                {{ b.etiqueta }}
              </span>
              <span class="shrink-0 tabular-nums">
                <span class="font-semibold text-slate-900">{{ b.texto }}</span>
                @if (b.detalle) {
                  <span class="ml-1 text-xs text-slate-500">{{ b.detalle }}</span>
                }
              </span>
            </div>
            <div class="mt-1 h-2 rounded-full bg-slate-100" aria-hidden="true">
              <div
                class="h-2 rounded-full bg-marca-600"
                [style.width.%]="ancho(b)"
                [style.min-width.px]="b.valor > 0 ? 4 : 0"
              ></div>
            </div>
          </li>
        }
      </ol>
    }
  `,
})
export class GraficoBarrasHorizontales {
  readonly barras = input.required<readonly Barra[]>();
  readonly titulo = input.required<string>();
  readonly vacio = input('Sin datos en el período.');
  readonly numerada = input(false);

  private readonly maximo = computed(() => Math.max(0, ...this.barras().map((b) => b.valor)));

  protected ancho(barra: Barra): number {
    const maximo = this.maximo();
    return maximo === 0 ? 0 : (barra.valor / maximo) * 100;
  }
}
