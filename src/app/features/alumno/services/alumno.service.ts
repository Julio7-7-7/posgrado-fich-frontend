import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Alumno, AlumnoUpdate } from '../models/alumno.model';

@Injectable({ providedIn: 'root' })
export class AlumnoService extends ApiService {
  private readonly endpoint = 'alumnos';

  getAll(q?: string): Observable<Alumno[]> {
    let params = new HttpParams();
    if (q && q.trim()) params = params.set('q', q.trim());
    return this.http.get<Alumno[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  buscar(q: string): Observable<Alumno[]> {
    return this.getAll(q);
  }

  crear(data: {
    correo: string;
    ci?: string | null;
    pasaporte?: string | null;
    numero_registro?: string | null;
    expedido?: string | null;
    nombre: string;
    apellido: string;
    fecha_nacimiento?: string | null;
    genero?: string | null;
    celular?: string | null;
    direccion?: string | null;
  }): Observable<Alumno> {
    return this.http.post<Alumno>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  actualizar(id: number, data: AlumnoUpdate): Observable<Alumno> {
    return this.http.patch<Alumno>(`${this.baseUrl}/${this.endpoint}/${id}`, data);
  }

  getMiPerfil(): Observable<Alumno> {
    return this.http.get<Alumno>(`${this.baseUrl}/${this.endpoint}/mi-perfil`);
  }
}
