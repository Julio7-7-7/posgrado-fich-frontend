import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { DisposicionHoras, DisposicionHorasCreate } from '../models/disposicion-horas.model';

@Injectable({ providedIn: 'root' })
export class DisposicionHorasService extends ApiService {
  private readonly endpoint = 'disposicion-horas';

  getAll(idTipoPrograma: number): Observable<DisposicionHoras[]> {
    const params = new HttpParams().set('id_tipo_programa', idTipoPrograma);
    return this.http.get<DisposicionHoras[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  create(data: DisposicionHorasCreate): Observable<DisposicionHoras> {
    return this.http.post<DisposicionHoras>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  activar(id: number): Observable<DisposicionHoras> {
    return this.http.patch<DisposicionHoras>(`${this.baseUrl}/${this.endpoint}/${id}/activar`, {});
  }
}
