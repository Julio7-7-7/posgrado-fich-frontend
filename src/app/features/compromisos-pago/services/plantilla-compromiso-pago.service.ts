import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  PlantillaCompromisoPago, PlantillaCompromisoPagoCreate, PlantillaCompromisoPagoUpdate,
} from '../models/compromiso-pago.model';

@Injectable({ providedIn: 'root' })
export class PlantillaCompromisoPagoService extends ApiService {
  private readonly endpoint = 'compromisos-pago/plantillas';

  listar(): Observable<PlantillaCompromisoPago[]> {
    return this.http.get<PlantillaCompromisoPago[]>(`${this.baseUrl}/${this.endpoint}/`);
  }

  crear(data: PlantillaCompromisoPagoCreate): Observable<PlantillaCompromisoPago> {
    return this.http.post<PlantillaCompromisoPago>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  editar(id: number, data: PlantillaCompromisoPagoUpdate): Observable<PlantillaCompromisoPago> {
    return this.http.patch<PlantillaCompromisoPago>(`${this.baseUrl}/${this.endpoint}/${id}`, data);
  }
}
