/** Forma que puede traer `error.error.detail` cuando el backend detecta una
 * solicitud duplicada: en vez de un 400 mudo, incluye el id de la solicitud
 * en curso para poder ofrecer "Continuar con la solicitud existente". */
export interface DetalleErrorEstructurado {
  mensaje: string;
  id_solicitud_existente?: number;
}

/** Extrae un mensaje de error legible sin importar si `detail` es un string
 * plano (la mayoría de los endpoints) o el objeto estructurado de arriba. */
export function extraerMensajeError(err: unknown, fallback: string): string {
  const detail = (err as { error?: { detail?: unknown } })?.error?.detail;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object' && 'mensaje' in detail) {
    return (detail as DetalleErrorEstructurado).mensaje;
  }
  return fallback;
}

/** Si el error trae un `id_solicitud_existente`, lo devuelve; si no, null. */
export function extraerSolicitudExistente(err: unknown): number | null {
  const detail = (err as { error?: { detail?: unknown } })?.error?.detail;
  if (detail && typeof detail === 'object' && 'id_solicitud_existente' in detail) {
    const id = (detail as DetalleErrorEstructurado).id_solicitud_existente;
    return typeof id === 'number' ? id : null;
  }
  return null;
}
