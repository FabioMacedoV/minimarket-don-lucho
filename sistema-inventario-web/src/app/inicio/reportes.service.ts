import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { ResumenVentas, ResumenVentasApi } from './resumen-ventas';

/** Acceso a los reportes de la API (`/api/reportes`). */
@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly http = inject(HttpClient);

  /**
   * @param dias Días del período, incluido hoy (7 a 90).
   * @returns El resumen listo para graficar.
   */
  resumenVentas(dias = 14): Observable<ResumenVentas> {
    return this.http
      .get<ResumenVentasApi>(`${environment.apiUrl}/reportes/ventas`, {
        params: new HttpParams().set('dias', dias),
      })
      .pipe(map((datos) => ResumenVentas.desdeApi(datos)));
  }
}
