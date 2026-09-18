import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { AlumnoAdmin, AlumnoAdminCreate, AlumnoAdminUpdate } from '../models/alumnos-admin.model';
import { AlumnoBuscarResponse } from '../../alumno/models/alumno.model';

@Injectable({ providedIn: 'root' })
export class AlumnosAdminService extends ApiService {
  private readonly endpoint = 'alumnos';

  getAll(): Observable<AlumnoAdmin[]> {
    return this.http.get<AlumnoAdmin[]>(`${this.baseUrl}/${this.endpoint}/`);
  }

  /** Busca cruzando alumnos+docentes+administrativos, para reutilizar los datos de
   * una persona que ya existe con otro perfil al dar de alta un alumno nuevo. */
  buscar(q: string): Observable<AlumnoBuscarResponse[]> {
    const params = new HttpParams().set('q', q);
    return this.http.get<AlumnoBuscarResponse[]>(`${this.baseUrl}/${this.endpoint}/buscar`, { params });
  }

  create(data: AlumnoAdminCreate): Observable<AlumnoAdmin> {
    return this.http.post<AlumnoAdmin>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  getByPeriodo(anio: number, semestre?: number): Observable<AlumnoAdmin[]> {
    let params = new HttpParams().set('anio', anio);
    if (semestre) {
      params = params.set('semestre', semestre);
    }
    return this.http.get<AlumnoAdmin[]>(`${this.baseUrl}/${this.endpoint}/por-periodo`, { params });
  }

  getById(id: number): Observable<AlumnoAdmin> {
    return this.http.get<AlumnoAdmin>(`${this.baseUrl}/${this.endpoint}/${id}`);
  }

  update(id: number, data: AlumnoAdminUpdate): Observable<AlumnoAdmin> {
    return this.http.patch<AlumnoAdmin>(`${this.baseUrl}/${this.endpoint}/${id}`, data);
  }
}
