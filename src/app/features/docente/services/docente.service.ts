import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Docente, DocenteBuscarResponse, DocenteCreate } from '../models/docente.model';
import { DetalleProgramaModulo } from '../../detalle-programa-modulo/models/detalle.model';

@Injectable({ providedIn: 'root' })
export class DocenteService extends ApiService {
  private readonly endpoint = 'docentes';

  getAll(estado?: string): Observable<Docente[]> {
    let params = new HttpParams();
    if (estado) {
      params = params.set('estado', estado);
    }
    return this.http.get<Docente[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  buscar(q: string): Observable<DocenteBuscarResponse[]> {
    const params = new HttpParams().set('q', q);
    return this.http.get<DocenteBuscarResponse[]>(`${this.baseUrl}/${this.endpoint}/buscar`, { params });
  }

  getById(id: number): Observable<Docente> {
    return this.http.get<Docente>(`${this.baseUrl}/${this.endpoint}/${id}`);
  }

  getMiPerfil(): Observable<Docente> {
    return this.http.get<Docente>(`${this.baseUrl}/${this.endpoint}/mi-perfil`);
  }

  create(data: DocenteCreate): Observable<Docente> {
    return this.http.post<Docente>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  update(id: number, data: Partial<DocenteCreate>): Observable<Docente> {
    return this.http.patch<Docente>(`${this.baseUrl}/${this.endpoint}/${id}`, data);
  }

  cancelar(id: number): Observable<Docente> {
    return this.http.patch<Docente>(`${this.baseUrl}/${this.endpoint}/${id}/cancelar`, {});
  }

  getModulos(idDocente: number): Observable<DetalleProgramaModulo[]> {
    let params = new HttpParams().set('id_docente', idDocente);
    return this.http.get<DetalleProgramaModulo[]>(`${this.baseUrl}/detalle-programa-modulo/`, { params });
  }
}
