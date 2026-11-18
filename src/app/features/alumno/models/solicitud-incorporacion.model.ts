export interface DocumentoSolicitud {
  id_solicitud_documento: number;
  id_requisito: number;
  nombre_requisito: string;
  url_documento: string | null;
  estado: string;
  fecha_entrega: string;
  subido_por_id_usuario?: number | null;
  subido_por?: string | null;
}

export interface SolicitudIncorporacion {
  id_solicitud: number;
  id_programa_version_edicion: number;
  id_modalidad_academica: number;
  id_tipo_descuento: number | null;
  id_carrera?: number | null;
}

export interface SolicitudMigracion {
  id_solicitud: number;
  id_edicion_destino: number;
  motivo: string;
}

// Subconjunto común entre `Solicitud` (solicitar/subir-documento) y
// `SolicitudConDetalle` (mis-solicitudes, ya enriquecida con programa/edición):
// las pantallas de alumno que solo necesitan estado/documentos tipan sus
// signals con esto para aceptar la respuesta de cualquiera de los dos
// endpoints sin casteos.
export interface SolicitudResumen {
  id_solicitud: number | null;
  estado: string;
  motivo_rechazo: string | null;
  documentos: DocumentoSolicitud[];
  incorporacion: SolicitudIncorporacion | null;
}

export interface Solicitud {
  id_solicitud: number;
  id_tipo_solicitud: number;
  tipo_codigo: string;
  id_alumno: number;
  id_detalle_origen: number | null;
  estado: string;
  motivo: string | null;
  motivo_rechazo: string | null;
  created_at: string;
  updated_at: string;
  docs_completados?: number;
  docs_total?: number;
  creado_por_id_usuario?: number | null;
  creado_por?: string | null;
  documentos: DocumentoSolicitud[];
  incorporacion: SolicitudIncorporacion | null;
  migracion: SolicitudMigracion | null;
}

export interface SolicitudConDetalle {
  tipo_creacion?: 'solicitud' | 'directa';
  id_solicitud: number | null;
  id_tipo_solicitud: number;
  tipo_codigo: string;
  id_alumno: number | null;
  id_detalle_programa_alumno?: number | null;
  alumno_nombre: string | null;
  alumno_apellido: string | null;
  alumno_ci: string | null;
  estado: string;
  motivo: string | null;
  motivo_rechazo: string | null;
  id_detalle_origen: number | null;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  programa_nombre: string | null;
  dpa_estado: string | null;
  dpa_modulo_inicio: number | null;
  dpa_id_modulo_inicio: number | null;
  creado_por_id_usuario?: number | null;
  creado_por?: string | null;
  revisado_por_id_usuario?: number | null;
  revisado_por?: string | null;
  fecha_revision?: string | null;
  created_at: string;
  docs_completados?: number;
  docs_total?: number;
  documentos: DocumentoSolicitud[];
  incorporacion: SolicitudIncorporacion | null;
  migracion: SolicitudMigracion | null;
}

export interface NotaPreviewItem {
  modulo_nombre: string;
  modulo_orden: number;
  nota: number;
  calificacion: string | null;
}

export interface PagoPreviewItem {
  concepto: string;
  monto: number;
  estado: string;
  fecha_pago: string;
}

export interface ModuloDestinoItem {
  modulo_nombre: string;
  modulo_orden: number;
  match: boolean;
}

export interface PreviewOrigen {
  id_detalle_programa_alumno: number;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  notas: NotaPreviewItem[];
  pagos: PagoPreviewItem[];
  total_notas: number;
  total_pagos: number;
  monto_total_pagos: number;
}

export interface PreviewDestino {
  id_programa_version_edicion: number;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  modulos: ModuloDestinoItem[];
  precio: number | null;
  cupo_disponible: number | null;
}

export interface PreviewMigracion {
  alumno: { id_alumno: number; nombre: string; apellido: string; ci: string | null };
  origen: PreviewOrigen;
  destino: PreviewDestino;
  resumen: { notas_a_migrar: number; pagos_a_migrar: number; monto_a_migrar: number };
}

export type TipoSolicitud = 'incorporacion' | 'migracion' | 'reincorporacion';

export interface SolicitudAdminItem {
  tipo: TipoSolicitud;
  id: number;
  estado: string;
  created_at: string;
  id_alumno: number | null;
  alumno_nombre: string | null;
  alumno_apellido: string | null;
  alumno_ci: string | null;
  id_detalle_programa_alumno: number | null;
  dpa_estado: string | null;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  programa_nombre: string | null;
  documentos?: DocumentoSolicitud[];
  motivo_rechazo?: string | null;
  es_migracion?: boolean;
  docs_completados?: number;
  docs_total?: number;
  creado_por_id_usuario?: number | null;
  creado_por?: string | null;
}

export interface PuedeMigrarResponse {
  puede: boolean;
  motivo: string | null;
}

export interface ModuloPendiente {
  id_modulo: number;
  nombre_modulo: string;
  orden_origen: number;
}

export interface ModuloCoincidencia {
  id_modulo: number;
  nombre_modulo: string;
  orden_origen: number;
  disponible: boolean;
  estado_destino: string | null;
  posicion_destino: number | null;
}

export interface DestinoRecomendado {
  id_programa_version_edicion: number;
  edicion: number | null;
  semestre: number | null;
  anio: number | null;
  estado: string;
  modalidad: string | null;
  precio: number | null;
  cupo_maximo: number | null;
  cupo_disponible: number | null;
  fecha_inicio: string | null;
  afinidad_pct: number;
  aprovechables: number;
  pendientes: number;
  coincidencias: ModuloCoincidencia[];
  recomendado: boolean;
  motivo_recomendacion: string;
}

export interface DestinosRecomendadosResponse {
  id_solicitud: number;
  id_alumno: number | null;
  alumno_nombre: string | null;
  alumno_apellido: string | null;
  modulo_inicio_origen: number | null;
  pendientes: ModuloPendiente[];
  destinos: DestinoRecomendado[];
}

export interface NotaCandidato {
  modulo_nombre: string;
  modulo_orden: number;
  nota: number;
  calificacion: string | null;
}

export interface CandidatoMigracion {
  id_alumno: number;
  alumno_nombre: string | null;
  alumno_apellido: string | null;
  alumno_ci: string | null;
  alumno_numero_registro: string | null;
  id_detalle_programa_alumno: number;
  id_programa_version_edicion: number;
  dpa_estado: string;
  programa_nombre: string | null;
  foto?: string | null;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  edicion_estado: string;
  notas: NotaCandidato[];
  id_solicitud_en_curso?: number | null;
  estado_solicitud_en_curso?: string | null;
  docs_completados?: number;
  docs_total?: number;
}

export interface CandidatoReincorporacion {
  id_alumno: number;
  alumno_nombre: string | null;
  alumno_apellido: string | null;
  alumno_ci: string | null;
  alumno_numero_registro: string | null;
  id_detalle_programa_alumno: number;
  id_programa_version_edicion: number;
  programa_nombre: string | null;
  foto?: string | null;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  edicion_estado: string;
  id_solicitud_en_curso?: number | null;
  estado_solicitud_en_curso?: string | null;
  docs_completados?: number;
  docs_total?: number;
}
