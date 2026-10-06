// Tipos estructurales (no uno de los `ProgramaVersion`/`ProgramaVersionEdicion`
// concretos) a propósito — el sistema tiene varios DTOs paralelos con esta
// misma forma (`edicion.model.ts`, `documentacion.model.ts`, reportes...) y
// esta utilidad necesita aceptarlos a todos sin que cada feature tenga que
// castear.
interface ConFoto {
  foto: string | null;
  programa: { foto: string | null };
}
interface ConVersion {
  programa_version: ConFoto;
}

/**
 * Foto efectiva de una versión: la propia si tiene, si no la del programa.
 * Edición no tiene foto propia (no existe esa columna) — siempre muestra la
 * de su versión, que a su vez cae a la del programa. Esto es solo para
 * MOSTRAR; el form de edición de versión sigue leyendo `version.foto` crudo
 * (sin heredar) para saber si la versión en sí tiene una propia.
 */
export function fotoVersion(version: ConFoto): string | null {
  return version.foto || version.programa.foto || null;
}

export function fotoEdicion(edicion: ConVersion): string | null {
  return fotoVersion(edicion.programa_version);
}
