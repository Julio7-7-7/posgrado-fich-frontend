import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ModuloVencidoIncompleto, RecuperatorioCargaRequest } from '../models/recuperatorio.model';
import { NotaResponse } from '../../notas/models/nota.model';

@Injectable({ providedIn: 'root' })
export class RecuperatorioService extends ApiService {

  getVencidosIncompletos(): Observable<ModuloVencidoIncompleto[]> {
    return this.http.get<ModuloVencidoIncompleto[]>(`${this.baseUrl}/notas/vencidos-incompletos`);
  }

  cargar(data: RecuperatorioCargaRequest): Observable<NotaResponse[]> {
    return this.http.post<NotaResponse[]>(`${this.baseUrl}/notas/recuperatorio`, data);
  }
}
