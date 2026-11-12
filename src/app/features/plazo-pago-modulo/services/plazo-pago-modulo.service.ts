import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PlazoPagoModulo, PlazoPagoModuloCreate, PlazoPagoModuloAplicarTodosRequest } from '../models/plazo-pago-modulo.model';

@Injectable({ providedIn: 'root' })
export class PlazoPagoModuloService extends ApiService {
  private readonly endpoint = 'plazo-pago-modulo';

  getAll(idTipoPrograma: number): Observable<PlazoPagoModulo[]> {
    const params = new HttpParams().set('id_tipo_programa', idTipoPrograma);
    return this.http.get<PlazoPagoModulo[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  create(data: PlazoPagoModuloCreate): Observable<PlazoPagoModulo> {
    return this.http.post<PlazoPagoModulo>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  aplicarATodos(data: PlazoPagoModuloAplicarTodosRequest): Observable<PlazoPagoModulo[]> {
    return this.http.post<PlazoPagoModulo[]>(`${this.baseUrl}/${this.endpoint}/aplicar-a-todos`, data);
  }
}
