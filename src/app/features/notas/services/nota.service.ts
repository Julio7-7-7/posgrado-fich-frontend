import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  NotaCreate, NotaUpdate, NotaResponse,
  DocenteEdicionCompleta, DocenteModuloDetalle, HistorialMovimientosResponse,
  NotasEdicionData, NotaHistorialItem,
} from '../models/nota.model';
import { ProgramaVersionEdicionResponse } from '../../documentacion/models/documentacion.model';

@Injectable({ providedIn: 'root' })
export class NotaService extends ApiService {

  getEdiciones(): Observable<ProgramaVersionEdicionResponse[]> {
    return this.http.get<ProgramaVersionEdicionResponse[]>(`${this.baseUrl}/programa-version-edicion/`);
  }

  getNotasPorEdicion(idEdicion: number): Observable<NotasEdicionData> {
    return this.http.get<NotasEdicionData>(`${this.baseUrl}/notas/por-edicion/${idEdicion}`);
  }

  getNotasPorDocente(idDocente: number): Observable<DocenteEdicionCompleta[]> {
    return this.http.get<DocenteEdicionCompleta[]>(`${this.baseUrl}/notas/por-docente/${idDocente}`);
  }

  getNotasPorModulo(idDpm: number): Observable<DocenteModuloDetalle> {
    return this.http.get<DocenteModuloDetalle>(`${this.baseUrl}/notas/por-modulo/${idDpm}`);
  }

  descargarAsistencia(idDpm: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/notas/por-modulo/${idDpm}/asistencia`, { responseType: 'blob' });
  }

  create(data: NotaCreate): Observable<NotaResponse> {
    return this.http.post<NotaResponse>(`${this.baseUrl}/notas/`, data);
  }

  update(id: number, data: NotaUpdate): Observable<NotaResponse> {
    return this.http.patch<NotaResponse>(`${this.baseUrl}/notas/${id}`, data);
  }

  getHistorialMovimientos(idAlumno: number): Observable<HistorialMovimientosResponse> {
    return this.http.get<HistorialMovimientosResponse>(`${this.baseUrl}/detalle-programa-alumno/historial-movimientos/${idAlumno}`);
  }

  getHistorialDeNota(idNota: number): Observable<NotaHistorialItem[]> {
    return this.http.get<NotaHistorialItem[]>(`${this.baseUrl}/notas/${idNota}/historial`);
  }
}
