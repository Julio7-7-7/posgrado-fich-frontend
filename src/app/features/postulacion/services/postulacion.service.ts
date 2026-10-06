import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { PostulacionCreate, PostulacionResponse } from '../models/postulacion.model';

const TOKEN_KEY_PREFIX = 'fich-postulacion-token-';

@Injectable({ providedIn: 'root' })
export class PostulacionService extends ApiService {
  private readonly endpoint = 'postulacion';

  crear(data: PostulacionCreate): Observable<PostulacionResponse> {
    return this.http.post<PostulacionResponse>(`${this.baseUrl}/${this.endpoint}/`, data);
  }

  subirDocumento(idSolicitud: number, idDoc: number, token: string, urlDocumento: string): Observable<PostulacionResponse> {
    return this.http.post<PostulacionResponse>(
      `${this.baseUrl}/${this.endpoint}/${idSolicitud}/documentos/${idDoc}`,
      { token, url_documento: urlDocumento },
    );
  }

  // El token de seguimiento no es un JWT de sesión — se guarda por separado,
  // por edición, para poder retomar la subida de documentos si recarga la
  // página a mitad de camino (no hay cuenta todavía, no hay AuthService).
  guardarToken(idEdicion: number, idSolicitud: number, token: string): void {
    try {
      sessionStorage.setItem(TOKEN_KEY_PREFIX + idEdicion, JSON.stringify({ idSolicitud, token }));
    } catch { /* no crítico */ }
  }

  recuperarToken(idEdicion: number): { idSolicitud: number; token: string } | null {
    try {
      const raw = sessionStorage.getItem(TOKEN_KEY_PREFIX + idEdicion);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  limpiarToken(idEdicion: number): void {
    try { sessionStorage.removeItem(TOKEN_KEY_PREFIX + idEdicion); } catch { /* no crítico */ }
  }
}
