import { environment } from '../../../environments/environment';

/**
 * Construye la URL de un archivo de /media.
 *
 * El backend sirve /media como mount estático anónimo en TODOS los entornos
 * (la landing pública muestra imágenes sin sesión) — no hace falta ni existe
 * un token que agregar.
 */
export function mediaUrl(ruta: string | null | undefined): string {
  if (!ruta) return '';
  return `${environment.apiUrl}${ruta}`;
}
