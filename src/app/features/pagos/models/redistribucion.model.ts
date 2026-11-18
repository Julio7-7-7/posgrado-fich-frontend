export interface AlumnoRetiradoPendiente {
  id_detalle_programa_alumno: number;
  id_alumno: number;
  nombre: string;
  apellido: string;
  ci: string | null;
  deuda_total: number;
}

export interface ModuloEdicionOpcion {
  id_detalle_programa_modulo: number;
  orden: number;
  nombre: string;
}

export interface PendientesResponse {
  retirados_pendientes: AlumnoRetiradoPendiente[];
  modulos: ModuloEdicionOpcion[];
}

export type ParticipantesRedistribucion = 'todos' | 'sin_beca';
export type MetodoRedistribucion = 'igualitario' | 'proporcional';

export interface RedistribucionCalcularRequest {
  id_programa_version_edicion: number;
  id_detalle_programa_modulo_corte: number;
  participantes: ParticipantesRedistribucion;
  metodo: MetodoRedistribucion;
}

export interface RedistribucionCrearRequest extends RedistribucionCalcularRequest {
  motivo: string;
  respaldo: string;
}

export interface AjusteAlumnoPreview {
  id_detalle_programa_alumno: number;
  nombre: string;
  apellido: string;
  monto_total_alumno: number;
  monto_por_modulo: number;
  modulos_afectados: number;
}

export interface RedistribucionPreviewResponse {
  monto_total: number;
  retirados_cubiertos: AlumnoRetiradoPendiente[];
  ajustes_por_alumno: AjusteAlumnoPreview[];
}

export interface RedistribucionDeudaResponse {
  id_redistribucion: number;
  id_programa_version_edicion: number;
  id_detalle_programa_modulo_corte: number;
  modulo_corte_nombre: string | null;
  participantes: ParticipantesRedistribucion;
  metodo: MetodoRedistribucion;
  monto_total: number;
  motivo: string;
  estado: 'activa' | 'anulada';
  motivo_anulacion: string | null;
  anulado_por: string | null;
  anulado_fecha: string | null;
  creado_por: string | null;
  created_at: string;
}
