import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  ReporteDeuda,
  ReporteDeudores,
  ReporteIngresos,
  ReporteParams,
  paramsLimpios,
} from '../../reportes/models/reporte.model';

@Injectable({ providedIn: 'root' })
export class ReporteEconomicoService extends ApiService {
  private readonly endpoint = 'reportes/economico';

  ingresos(params: ReporteParams): Observable<ReporteIngresos> {
    return this.http.get<ReporteIngresos>(`${this.baseUrl}/${this.endpoint}/ingresos`, {
      params: paramsLimpios(params),
    });
  }

  deuda(params: ReporteParams): Observable<ReporteDeuda> {
    return this.http.get<ReporteDeuda>(`${this.baseUrl}/${this.endpoint}/deuda`, {
      params: paramsLimpios(params),
    });
  }

  deudores(params: ReporteParams): Observable<ReporteDeudores> {
    return this.http.get<ReporteDeudores>(`${this.baseUrl}/${this.endpoint}/deudores`, {
      params: paramsLimpios(params),
    });
  }
}
