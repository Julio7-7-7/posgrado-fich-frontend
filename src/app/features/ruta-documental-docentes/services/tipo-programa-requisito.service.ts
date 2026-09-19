import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { RequisitoResponse } from '../../requisitos/models/requisito.model';

@Injectable({ providedIn: 'root' })
export class TipoProgramaRequisitoService extends ApiService {
  getAll(idTipoPrograma: number): Observable<RequisitoResponse[]> {
    return this.http.get<RequisitoResponse[]>(`${this.baseUrl}/tipo-programa-requisito/${idTipoPrograma}`);
  }

  sincronizar(idTipoPrograma: number, requisitos: number[]): Observable<RequisitoResponse[]> {
    return this.http.put<RequisitoResponse[]>(`${this.baseUrl}/tipo-programa-requisito/${idTipoPrograma}`, { requisitos });
  }
}
