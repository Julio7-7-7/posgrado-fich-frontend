import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PlazoEntregaFisica, PlazoEntregaFisicaCreate, PlazoEntregaFisicaAplicarTodosRequest } from '../models/plazo-entrega-fisica.model';

@Injectable({ providedIn: 'root' })
export class PlazoEntregaFisicaService extends ApiService {
  private readonly endpoint = 'plazo-entrega-fisica';

  getAll(idTipoPrograma: number): Observable<PlazoEntregaFisica[]> {
    const params = new HttpParams().set('id_tipo_programa', idTipoPrograma);
    return this.http.get<PlazoEntregaFisica[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  create(data: PlazoEntregaFisicaCreate): Observable<PlazoEntregaFisica> {
    return this.http.post<PlazoEntregaFisica>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  aplicarATodos(data: PlazoEntregaFisicaAplicarTodosRequest): Observable<PlazoEntregaFisica[]> {
    return this.http.post<PlazoEntregaFisica[]>(`${this.baseUrl}/${this.endpoint}/aplicar-a-todos`, data);
  }
}
