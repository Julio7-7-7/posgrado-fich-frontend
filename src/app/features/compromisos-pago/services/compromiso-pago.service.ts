import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  CompromisoPago, CompromisoPagoVersion, ContextoMerge,
} from '../models/compromiso-pago.model';

@Injectable({ providedIn: 'root' })
export class CompromisoPagoService extends ApiService {
  private readonly endpoint = 'compromisos-pago';

  listar(): Observable<CompromisoPago[]> {
    return this.http.get<CompromisoPago[]>(`${this.baseUrl}/${this.endpoint}/`);
  }

  contextoMerge(idDetalleProgramaAlumno: number): Observable<ContextoMerge> {
    return this.http.get<ContextoMerge>(`${this.baseUrl}/${this.endpoint}/contexto-merge/${idDetalleProgramaAlumno}`);
  }

  crear(idDetalleProgramaAlumno: number, contenidoHtml: string, idPlantillaOrigen: number | null): Observable<CompromisoPago> {
    return this.http.post<CompromisoPago>(`${this.baseUrl}/${this.endpoint}/${idDetalleProgramaAlumno}`, {
      contenido_html: contenidoHtml,
      id_plantilla_origen: idPlantillaOrigen,
    });
  }

  editar(id: number, contenidoHtml: string): Observable<CompromisoPago> {
    return this.http.patch<CompromisoPago>(`${this.baseUrl}/${this.endpoint}/${id}`, { contenido_html: contenidoHtml });
  }

  versiones(id: number): Observable<CompromisoPagoVersion[]> {
    return this.http.get<CompromisoPagoVersion[]>(`${this.baseUrl}/${this.endpoint}/${id}/versiones`);
  }

  anular(id: number, motivoAnulacion: string): Observable<CompromisoPago> {
    return this.http.patch<CompromisoPago>(`${this.baseUrl}/${this.endpoint}/${id}/anular`, { motivo_anulacion: motivoAnulacion });
  }

  exportarWord(id: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${this.endpoint}/${id}/exportar-word`, { responseType: 'blob' });
  }
}
