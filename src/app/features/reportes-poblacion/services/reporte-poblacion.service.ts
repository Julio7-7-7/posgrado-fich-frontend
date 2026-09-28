import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ReporteParams, ReportePoblacion, paramsLimpios } from '../../reportes/models/reporte.model';

@Injectable({ providedIn: 'root' })
export class ReportePoblacionService extends ApiService {
  private readonly endpoint = 'reportes/poblacion';

  obtener(params: ReporteParams): Observable<ReportePoblacion> {
    return this.http.get<ReportePoblacion>(`${this.baseUrl}/${this.endpoint}`, {
      params: paramsLimpios(params),
    });
  }
}
