import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  ProgramaVersionEdicionResponse, PostulanteResponse, ControlDocumentacionResponse, ControlDocumentacionUpdate,
  BusquedaPostulanteItem, HistorialBecaItem,
} from '../models/documentacion.model';

@Injectable({ providedIn: 'root' })
export class DocumentacionService extends ApiService {
  getEdiciones(): Observable<ProgramaVersionEdicionResponse[]> {
    return this.http.get<ProgramaVersionEdicionResponse[]>(`${this.baseUrl}/programa-version-edicion/`);
  }

  getPostulantesPorEdicion(idEdicion: number): Observable<PostulanteResponse[]> {
    return this.http.get<PostulanteResponse[]>(`${this.baseUrl}/programa-version-edicion/${idEdicion}/postulantes`);
  }

  buscarPostulantes(q: string): Observable<BusquedaPostulanteItem[]> {
    return this.http.get<BusquedaPostulanteItem[]>(
      `${this.baseUrl}/programa-version-edicion/buscar-postulantes`, { params: { q } });
  }

  updateControlDocumentacion(id: number, data: ControlDocumentacionUpdate): Observable<any> {
    return this.http.patch(`${this.baseUrl}/control-documentacion/${id}`, data);
  }

  aprobarTodos(idDetalle: number, ids?: number[]): Observable<ControlDocumentacionResponse[]> {
    return this.http.post<ControlDocumentacionResponse[]>(
      `${this.baseUrl}/control-documentacion/aprobar-todos/${idDetalle}`,
      ids ? { ids } : {});
  }

  guardarFormularioDescuento(idDetalle: number, numeroFormularioDescuento: string): Observable<unknown> {
    return this.http.patch(
      `${this.baseUrl}/detalle-programa-alumno/${idDetalle}/formulario-descuento`,
      { numero_formulario_descuento: numeroFormularioDescuento });
  }

  confirmar(idDetalle: number, ambito: 'inscripcion' | 'beca'): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/detalle-programa-alumno/${idDetalle}/confirmar/${ambito}`, {});
  }

  rechazarBeca(idDetalle: number, motivo: string): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/detalle-programa-alumno/${idDetalle}/rechazar-beca`, { motivo });
  }

  reactivarBeca(idDetalle: number, motivo: string, respaldo: string): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/detalle-programa-alumno/${idDetalle}/reactivar-beca`, { motivo, respaldo });
  }

  anularBeca(idDetalle: number, motivo: string, respaldo: string): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/detalle-programa-alumno/${idDetalle}/anular-beca`, { motivo, respaldo });
  }

  historialBeca(idDetalle: number): Observable<HistorialBecaItem[]> {
    return this.http.get<HistorialBecaItem[]>(`${this.baseUrl}/detalle-programa-alumno/${idDetalle}/historial-beca`);
  }

  marcarCarpetaFisica(idDetalle: number, recibida: boolean): Observable<unknown> {
    return this.http.patch(`${this.baseUrl}/detalle-programa-alumno/${idDetalle}/carpeta-fisica`, { recibida });
  }
}
