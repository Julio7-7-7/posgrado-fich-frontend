import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ReporteParams, ReporteRendimiento, paramsLimpios } from '../../reportes/models/reporte.model';

@Injectable({ providedIn: 'root' })
export class ReporteRendimientoService extends ApiService {
  private readonly endpoint = 'reportes/rendimiento';

  obtener(params: ReporteParams): Observable<ReporteRendimiento> {
    return this.http.get<ReporteRendimiento>(`${this.baseUrl}/${this.endpoint}`, {
      params: paramsLimpios(params),
    });
  }
}
