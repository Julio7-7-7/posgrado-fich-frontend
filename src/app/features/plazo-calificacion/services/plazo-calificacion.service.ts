import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PlazoCalificacion, PlazoCalificacionCreate, PlazoCalificacionAplicarTodosRequest } from '../models/plazo-calificacion.model';

@Injectable({ providedIn: 'root' })
export class PlazoCalificacionService extends ApiService {
  private readonly endpoint = 'plazo-calificacion';

  getAll(idTipoPrograma: number): Observable<PlazoCalificacion[]> {
    const params = new HttpParams().set('id_tipo_programa', idTipoPrograma);
    return this.http.get<PlazoCalificacion[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  create(data: PlazoCalificacionCreate): Observable<PlazoCalificacion> {
    return this.http.post<PlazoCalificacion>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  aplicarATodos(data: PlazoCalificacionAplicarTodosRequest): Observable<PlazoCalificacion[]> {
    return this.http.post<PlazoCalificacion[]>(`${this.baseUrl}/${this.endpoint}/aplicar-a-todos`, data);
  }
}
