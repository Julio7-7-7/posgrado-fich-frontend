import { environment } from '../../../environments/environment';

/**
 * Construye la URL de un archivo de /media.
 *
 * En local (environment.production=false) devuelve la URL directa: el mount
 * estático anónimo del backend sirve el archivo sin cambios.
 * En producción el backend exige autenticación en /media, así que se agrega
 * el token JWT como query param (?token=) para que <img>/<a>/window.open
 * sigan funcionando (no pueden enviar cabeceras en peticiones simples).
 *
 * Es una función pura (sin DI) para poder usarla en cualquier componente sin
 * tocar su constructor. El token se lee de localStorage igual que AuthService.
 */
export function mediaUrl(ruta: string | null | undefined): string {
  if (!ruta) return '';
  let full = `${environment.apiUrl}${ruta}`;
  if (environment.production) {
    const token = localStorage.getItem('auth_token');
    if (token) {
      full += (full.includes('?') ? '&' : '?') + `token=${encodeURIComponent(token)}`;
    }
  }
  return full;
}