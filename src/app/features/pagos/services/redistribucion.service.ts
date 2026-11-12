import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  PendientesResponse, RedistribucionCalcularRequest, RedistribucionCrearRequest,
  RedistribucionPreviewResponse, RedistribucionDeudaResponse,
} from '../models/redistribucion.model';

@Injectable({ providedIn: 'root' })
export class RedistribucionService extends ApiService {

  getPendientes(idEdicion: number): Observable<PendientesResponse> {
    return this.http.get<PendientesResponse>(`${this.baseUrl}/redistribucion-deuda/pendientes/${idEdicion}`);
  }

  preview(data: RedistribucionCalcularRequest): Observable<RedistribucionPreviewResponse> {
    return this.http.post<RedistribucionPreviewResponse>(`${this.baseUrl}/redistribucion-deuda/preview`, data);
  }

  crear(data: RedistribucionCrearRequest): Observable<RedistribucionDeudaResponse> {
    return this.http.post<RedistribucionDeudaResponse>(`${this.baseUrl}/redistribucion-deuda/`, data);
  }

  getPorEdicion(idEdicion: number): Observable<RedistribucionDeudaResponse[]> {
    return this.http.get<RedistribucionDeudaResponse[]>(`${this.baseUrl}/redistribucion-deuda/por-edicion/${idEdicion}`);
  }

  anular(id: number, motivoAnulacion: string): Observable<RedistribucionDeudaResponse> {
    return this.http.patch<RedistribucionDeudaResponse>(`${this.baseUrl}/redistribucion-deuda/${id}/anular`, { motivo_anulacion: motivoAnulacion });
  }
}
