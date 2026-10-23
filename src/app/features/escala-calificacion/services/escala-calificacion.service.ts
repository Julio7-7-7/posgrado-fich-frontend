import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { EscalaCalificacion, EscalaCalificacionCreate } from '../models/escala-calificacion.model';

@Injectable({ providedIn: 'root' })
export class EscalaCalificacionService extends ApiService {
  private readonly endpoint = 'escalas-calificacion';

  getAll(idTipoPrograma: number): Observable<EscalaCalificacion[]> {
    const params = new HttpParams().set('id_tipo_programa', idTipoPrograma);
    return this.http.get<EscalaCalificacion[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  create(data: EscalaCalificacionCreate): Observable<EscalaCalificacion> {
    return this.http.post<EscalaCalificacion>(`${this.baseUrl}/${this.endpoint}/`, data);
  }
}
