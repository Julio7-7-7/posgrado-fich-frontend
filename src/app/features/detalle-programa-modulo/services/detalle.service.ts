import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { DetalleProgramaModulo, DetalleUpdate } from '../models/detalle.model';
import { ListaModuloGenerarResponse, ListaModuloHistorialResponse, AlumnoListaModulo } from '../models/lista-modulo.model';

export interface ReordenarItem {
  id_detalle: number;
  orden: number;
}

export interface ReordenarRequest {
  id_edicion: number;
  ordenes: ReordenarItem[];
}

@Injectable({ providedIn: 'root' })
export class DetalleService extends ApiService {
  private readonly endpoint = 'detalle-programa-modulo';

  getAll(edicion_id?: number, programa_id?: number, disponible?: boolean): Observable<DetalleProgramaModulo[]> {
    let params = new HttpParams();
    if (edicion_id) {
      params = params.set('edicion_id', edicion_id);
    }
    if (programa_id) {
      params = params.set('programa_id', programa_id);
    }
    if (disponible) {
      params = params.set('disponible', 'true');
    }
    return this.http.get<DetalleProgramaModulo[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  getById(id: number): Observable<DetalleProgramaModulo> {
    return this.http.get<DetalleProgramaModulo>(`${this.baseUrl}/${this.endpoint}/${id}`);
  }

  update(id: number, data: DetalleUpdate): Observable<DetalleProgramaModulo> {
    return this.http.patch<DetalleProgramaModulo>(`${this.baseUrl}/${this.endpoint}/${id}`, data);
  }

  reordenar(data: ReordenarRequest): Observable<any> {
    return this.http.post(`${this.baseUrl}/${this.endpoint}/reordenar`, data);
  }

  candidatosListaProgramacion(id: number): Observable<AlumnoListaModulo[]> {
    return this.http.get<AlumnoListaModulo[]>(
      `${this.baseUrl}/${this.endpoint}/${id}/lista-programacion/candidatos`,
    );
  }

  generarListaProgramacion(id: number, idsAlumnos: number[]): Observable<ListaModuloGenerarResponse> {
    return this.http.post<ListaModuloGenerarResponse>(
      `${this.baseUrl}/${this.endpoint}/${id}/lista-programacion`,
      { ids_alumnos: idsAlumnos },
    );
  }

  historialListaProgramacion(id: number): Observable<ListaModuloHistorialResponse[]> {
    return this.http.get<ListaModuloHistorialResponse[]>(
      `${this.baseUrl}/${this.endpoint}/${id}/lista-programacion/historial`,
    );
  }

  obtenerListaProgramacion(id: number, idLista: number): Observable<ListaModuloGenerarResponse> {
    return this.http.get<ListaModuloGenerarResponse>(
      `${this.baseUrl}/${this.endpoint}/${id}/lista-programacion/${idLista}`,
    );
  }

}
