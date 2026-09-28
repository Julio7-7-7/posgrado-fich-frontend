import { Injectable } from '@angular/core';
import { Observable, catchError, shareReplay, throwError } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { OpcionesReportes } from '../models/reporte.model';

/**
 * Catálogos de los reportes (programas, versiones, ediciones, carreras, modalidades).
 * Es el mismo para los tres reportes, así que se pide una sola vez y se comparte:
 * con `refCount: false` las tres rutas piden el mismo HTTP y el catálogo no se
 * vuelve a bajar cada vez que se entra a otra pantalla.
 */
@Injectable({ providedIn: 'root' })
export class ReporteOpcionesService extends ApiService {
  private readonly endpoint = 'reportes';
  private cache$?: Observable<OpcionesReportes>;

  opciones(): Observable<OpcionesReportes> {
    if (!this.cache$) {
      this.cache$ = this.http
        .get<OpcionesReportes>(`${this.baseUrl}/${this.endpoint}/opciones`)
        .pipe(
          catchError((err) => {
            this.cache$ = undefined;
            return throwError(() => err);
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.cache$;
  }
}
