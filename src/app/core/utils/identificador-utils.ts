export interface AlumnoIdentificador {
  numero_registro?: string | null;
  ci?: string | null;
}

/** Fuente única: en todo listado/documento, el número de registro es el identificador
 * primario del alumno; cae a C.I. solo cuando no tiene número de registro asignado. */
export function identificadorAlumno(a: AlumnoIdentificador | null | undefined): string {
  if (!a) return '—';
  return a.numero_registro || a.ci || '—';
}

export function etiquetaIdentificadorAlumno(a: AlumnoIdentificador | null | undefined): string {
  return a?.numero_registro ? 'N.° Registro' : 'C.I.';
}
