import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ContratacionDocente, ContratacionCreate, ContratacionUpdate } from '../models/contratacion.model';

@Injectable({ providedIn: 'root' })
export class ContratacionService extends ApiService {
  private readonly endpoint = 'contratacion-docente';

  getAll(docenteId?: number, detalleId?: number, estado?: string, q?: string, programaId?: number): Observable<ContratacionDocente[]> {
    let params = new HttpParams();
    if (docenteId) params = params.set('docente_id', docenteId);
    if (detalleId) params = params.set('detalle_id', detalleId);
    if (estado) params = params.set('estado', estado);
    if (q) params = params.set('q', q);
    if (programaId) params = params.set('programa_id', programaId);
    return this.http.get<ContratacionDocente[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  getById(id: number): Observable<ContratacionDocente> {
    return this.http.get<ContratacionDocente>(`${this.baseUrl}/${this.endpoint}/${id}`);
  }

  create(data: ContratacionCreate): Observable<ContratacionDocente> {
    return this.http.post<ContratacionDocente>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  update(id: number, data: ContratacionUpdate): Observable<ContratacionDocente> {
    return this.http.patch<ContratacionDocente>(`${this.baseUrl}/${this.endpoint}/${id}`, data);
  }

  truncar(id: number): Observable<ContratacionDocente> {
    return this.http.patch<ContratacionDocente>(`${this.baseUrl}/${this.endpoint}/${id}/truncar`, {});
  }
}
