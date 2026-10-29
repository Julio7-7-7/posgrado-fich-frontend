export interface AlumnoPendienteInfo {
  id_detalle_programa_alumno: number;
  alumno: { id_alumno: number; nombre: string; apellido: string; ci: string | null } | null;
  pagado: boolean;
}

export interface ModuloVencidoIncompleto {
  id_detalle_programa_modulo: number;
  modulo_nombre: string;
  modulo_sigla: string;
  edicion_numero: number;
  edicion_anio: number;
  edicion_semestre: number;
  programa_nombre: string;
  docente_nombre: string | null;
  fecha_fin: string | null;
  alumnos_pendientes: AlumnoPendienteInfo[];
}

export interface RecuperatorioNotaItem {
  id_detalle_programa_alumno: number;
  nota: number;
  fecha: string;
}

export interface RecuperatorioCargaRequest {
  id_detalle_programa_modulo: number;
  motivo: string;
  comprobante: string;
  notas: RecuperatorioNotaItem[];
}
