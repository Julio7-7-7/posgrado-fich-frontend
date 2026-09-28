import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ReporteEconomico, ReporteParams, paramsLimpios } from '../../reportes/models/reporte.model';

@Injectable({ providedIn: 'root' })
export class ReporteEconomicoService extends ApiService {
  private readonly endpoint = 'reportes/economico';

  obtener(params: ReporteParams): Observable<ReporteEconomico> {
    return this.http.get<ReporteEconomico>(`${this.baseUrl}/${this.endpoint}`, {
      params: paramsLimpios(params),
    });
  }
}
