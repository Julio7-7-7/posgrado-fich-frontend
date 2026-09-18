import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  UserAdminResponse, UserAdminCreate, UserAdminUpdate,
  UserUpdateRoles, PaginatedUsersResponse,
  AsignarCredenciales, PaginatedPersonasResponse,
} from '../models/usuarios.model';

@Injectable({ providedIn: 'root' })
export class UsuariosService extends ApiService {
  getAll(page: number = 1, perPage: number = 20, q = ''): Observable<PaginatedUsersResponse> {
    const term = q.trim() ? `&q=${encodeURIComponent(q.trim())}` : '';
    return this.http.get<PaginatedUsersResponse>(`${this.baseUrl}/usuarios/?page=${page}&per_page=${perPage}${term}`);
  }

  getPersonas(
    page: number = 1,
    perPage: number = 20,
    q = '',
    tipo: string | null = null,
    conCuenta: string | null = null,
    activo: string | null = null,
  ): Observable<PaginatedPersonasResponse> {
    const params = [`page=${page}`, `per_page=${perPage}`];
    if (q.trim()) params.push(`q=${encodeURIComponent(q.trim())}`);
    if (tipo) params.push(`tipo=${tipo}`);
    if (conCuenta) params.push(`con_cuenta=${conCuenta}`);
    if (activo) params.push(`activo=${activo}`);
    return this.http.get<PaginatedPersonasResponse>(`${this.baseUrl}/personas/?${params.join('&')}`);
  }

  asignarCredenciales(data: AsignarCredenciales): Observable<UserAdminResponse> {
    return this.http.post<UserAdminResponse>(`${this.baseUrl}/usuarios/asignar-credenciales`, data);
  }

  getById(id: number): Observable<UserAdminResponse> {
    return this.http.get<UserAdminResponse>(`${this.baseUrl}/usuarios/${id}`);
  }

  create(data: UserAdminCreate): Observable<any> {
    return this.http.post(`${this.baseUrl}/usuarios/`, data);
  }

  update(id: number, data: UserAdminUpdate): Observable<UserAdminResponse> {
    return this.http.patch<UserAdminResponse>(`${this.baseUrl}/usuarios/${id}`, data);
  }

  updateRoles(id: number, data: UserUpdateRoles): Observable<any> {
    return this.http.put(`${this.baseUrl}/usuarios/${id}/roles`, data);
  }

  toggleActive(id: number): Observable<any> {
    return this.http.put(`${this.baseUrl}/usuarios/${id}/activo`, {});
  }
}
