import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface RolInfo {
  id_rol: number;
  nombre: string;
  descripcion: string;
}

export interface PermisoInfo {
  id_permiso: number;
  codigo: string;
  descripcion: string | null;
}

export interface UserInfo {
  id_usuario: number;
  email: string;
  activo: boolean;
  rol: string;
  id_rol: number;
  id_profile: number | null;
  profile_type: string | null;
  must_change_password: boolean;
  permisos: PermisoInfo[];
  roles: RolInfo[];
  password_changed_at?: string | null;
}

export interface MeProfile {
  id: number;
  ci: string | null;
  nombre: string;
  correo: string | null;
  tipo: string;
  cargo?: string | null;
}

export interface MeResponse {
  id_usuario: number;
  email: string;
  activo: boolean;
  rol: string;
  permisos: PermisoInfo[];
  roles: RolInfo[];
  profile: MeProfile | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: UserInfo;
}

export interface LoginStep1Response {
  id_usuario: number;
  email: string;
  roles: RolInfo[];
}

export interface RegistroRequest {
  email: string;
  password: string;
  ci?: string | null;
  expedido?: string | null;
  pasaporte?: string | null;
  numero_registro?: string | null;
  nombre?: string;
  apellido?: string;
  fecha_nacimiento?: string | null;
  genero?: string | null;
  celular?: string | null;
  direccion?: string | null;
  honeypot?: string;
  turnstile_token?: string | null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = environment.apiUrl;

  readonly user = signal<UserInfo | null>(null);
  readonly token = signal<string | null>(null);
  readonly isLogged = computed(() => this.user() !== null);
  readonly permisos = computed(() => this.user()?.permisos ?? []);
  readonly roles = computed(() => this.user()?.roles ?? []);

  constructor() {
    const saved = localStorage.getItem('auth_user');
    const savedToken = localStorage.getItem('auth_token');
    if (saved && savedToken) {
      this.user.set(JSON.parse(saved));
      this.token.set(savedToken);
    }
  }

  hasPermiso(codigo: string): boolean {
    return this.permisos().some(p => p.codigo === codigo);
  }

  hasAlgunPermiso(codigos: string[]): boolean {
    return codigos.some(c => this.hasPermiso(c));
  }

  login(email: string, password: string) {
    return this.http.post<LoginStep1Response>(`${this.apiUrl}/auth/login`, {
      email, password
    });
  }

  register(data: RegistroRequest) {
    return this.http.post<TokenResponse>(`${this.apiUrl}/auth/registro`, data);
  }

  cambiarPassword(passwordActual: string, passwordNuevo: string) {
    return this.http.patch<{ detail: string }>(`${this.apiUrl}/auth/cambiar-password`, {
      password_actual: passwordActual,
      password_nuevo: passwordNuevo,
    });
  }

  seleccionarRol(id_usuario: number, id_rol: number) {
    return this.http.post<TokenResponse>(`${this.apiUrl}/auth/seleccionar-rol`, {
      id_usuario, id_rol
    });
  }

  guardarSesion(resp: TokenResponse) {
    localStorage.setItem('auth_token', resp.access_token);
    localStorage.setItem('auth_user', JSON.stringify(resp.user));
    this.token.set(resp.access_token);
    this.user.set(resp.user);
  }

  logout() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    this.token.set(null);
    this.user.set(null);
    this.router.navigate(['/']);
  }

  getRoles() {
    return this.http.get<RolInfo[]>(`${this.apiUrl}/auth/roles`);
  }

  me(): Observable<MeResponse> {
    return this.http.get<MeResponse>(`${this.apiUrl}/auth/me`);
  }
}
