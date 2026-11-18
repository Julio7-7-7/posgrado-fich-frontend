export type NivelHistorialDeuda = 'deuda' | 'abandono' | 'limpio';

export interface InscripcionDeudaItem {
  id_detalle_programa_alumno: number;
  deuda: number;
  fecha_inscripcion: string | null;
  programa: string;
  tipo_programa: string;
  edicion: number;
  anio: number;
  semestre: number;
}

export interface HistorialDeudaResponse {
  nivel: NivelHistorialDeuda;
  inscripciones_con_deuda: InscripcionDeudaItem[];
  inscripciones_abandono: InscripcionDeudaItem[];
}
