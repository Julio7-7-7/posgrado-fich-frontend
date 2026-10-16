import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Administrativo, AdministrativoBuscarResponse, AdministrativoCreate } from '../models/administrativo.model';

@Injectable({ providedIn: 'root' })
export class AdministrativoService extends ApiService {
  private readonly endpoint = 'administrativos';

  getAll(estado?: string): Observable<Administrativo[]> {
    let params = new HttpParams();
    if (estado) {
      params = params.set('estado', estado);
    }
    return this.http.get<Administrativo[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  buscar(q: string): Observable<AdministrativoBuscarResponse[]> {
    const params = new HttpParams().set('q', q);
    return this.http.get<AdministrativoBuscarResponse[]>(`${this.baseUrl}/${this.endpoint}/buscar`, { params });
  }

  getById(id: number): Observable<Administrativo> {
    return this.http.get<Administrativo>(`${this.baseUrl}/${this.endpoint}/${id}`);
  }

  getMiPerfil(): Observable<Administrativo> {
    return this.http.get<Administrativo>(`${this.baseUrl}/${this.endpoint}/mi-perfil`);
  }

  create(data: AdministrativoCreate): Observable<Administrativo> {
    return this.http.post<Administrativo>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  update(id: number, data: Partial<AdministrativoCreate>): Observable<Administrativo> {
    return this.http.patch<Administrativo>(`${this.baseUrl}/${this.endpoint}/${id}`, data);
  }

  cambiarEstado(id: number): Observable<Administrativo> {
    return this.http.patch<Administrativo>(`${this.baseUrl}/${this.endpoint}/${id}/cambiar-estado`, {});
  }
}