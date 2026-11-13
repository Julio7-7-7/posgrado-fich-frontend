import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { HistorialDeudaResponse } from '../models/historial-deuda.model';

@Injectable({ providedIn: 'root' })
export class HistorialDeudaService extends ApiService {
  consultar(idAlumno: number): Observable<HistorialDeudaResponse> {
    return this.http.get<HistorialDeudaResponse>(`${this.baseUrl}/alumnos/${idAlumno}/historial-deuda`);
  }
}
