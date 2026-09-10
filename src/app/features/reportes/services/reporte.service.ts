import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  OpcionesReportes,
  ReporteEconomico,
  ReportePoblacion,
  ReporteRendimiento,
} from '../models/reporte.model';

export type FiltroReportes = {
  desde?: string;
  hasta?: string;
  id_carrera?: number | null;
  id_programa?: number | null;
  id_version?: number | null;
};

@Injectable({ providedIn: 'root' })
export class ReporteService extends ApiService {
  private readonly endpoint = 'reportes';

  opciones(): Observable<OpcionesReportes> {
    return this.http.get<OpcionesReportes>(`${this.baseUrl}/${this.endpoint}/opciones`);
  }

  economico(params: FiltroReportes): Observable<ReporteEconomico> {
    return this.http.get<ReporteEconomico>(`${this.baseUrl}/${this.endpoint}/economico`, { params: this.clean(params) });
  }

  poblacion(params: FiltroReportes): Observable<ReportePoblacion> {
    return this.http.get<ReportePoblacion>(`${this.baseUrl}/${this.endpoint}/poblacion`, { params: this.clean(params) });
  }

  rendimiento(params: FiltroReportes): Observable<ReporteRendimiento> {
    return this.http.get<ReporteRendimiento>(`${this.baseUrl}/${this.endpoint}/rendimiento`, { params: this.clean(params) });
  }

  private clean(params: Record<string, unknown>): Record<string, string | number> {
    const out: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') out[k] = v as string | number;
    }
    return out;
  }
}
