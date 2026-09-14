import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Administrativo, AdministrativoCreate, PersonaAdministrativoBuscar } from '../models/administrativo.model';

@Injectable({ providedIn: 'root' })
export class AdministrativoService extends ApiService {
  private readonly endpoint = 'administrativos';

  buscarPersonas(q: string): Observable<PersonaAdministrativoBuscar[]> {
    let params = new HttpParams().set('q', q);
    return this.http.get<PersonaAdministrativoBuscar[]>(`${this.baseUrl}/${this.endpoint}/buscar`, { params });
  }

  getAll(estado?: string): Observable<Administrativo[]> {
    let params = new HttpParams();
    if (estado) {
      params = params.set('estado', estado);
    }
    return this.http.get<Administrativo[]>(`${this.baseUrl}/${this.endpoint}/`, { params });
  }

  getById(id: number): Observable<Administrativo> {
    return this.http.get<Administrativo>(`${this.baseUrl}/${this.endpoint}/${id}`);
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