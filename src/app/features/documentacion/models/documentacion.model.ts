export interface RequisitoColumn {
  id: number;
  nombre: string;
}

export interface ControlDocumentacionResponse {
  id_control_documentacion: number;
  id_requisito: number;
  origen: 'inscripcion' | 'beca';
  estado: string;
  url_documento: string | null;
  fecha_entrega: string | null;
  fecha_revision: string | null;
  revisado_por_id_usuario?: number | null;
  revisado_por?: string | null;
  observaciones: string | null;
  requisito_nombre?: string;
}

export interface ControlDocumentacionUpdate {
  estado?: string;
  url_documento?: string | null;
  observaciones?: string | null;
}

export interface PostulanteResponse {
  id_detalle_programa_alumno: number;
  id_modalidad_academica: number;
  nombre_modalidad: string;
  id_carrera: number | null;
  carrera: string | null;
  estado: string;
  fecha_inscripcion: string | null;
  id_tipo_descuento: number | null;
  descuento_aplicado: number;
  inscripcion_confirmada: boolean;
  beca_confirmada: boolean;
  carpeta_fisica_recibida: boolean;
  fecha_limite_carpeta_fisica: string | null;
  dias_restantes_carpeta_fisica: number | null;
  dias_totales_plazo_carpeta_fisica: number | null;
  numero_formulario_descuento: string | null;
  modulo_inicio: number;
  alumno: {
    id_alumno: number;
    nombre: string;
    apellido: string;
    ci: string | null;
    correo: string | null;
    numero_registro: string | null;
  } | null;
  control_documentacion: ControlDocumentacionResponse[];
  docs_completados: number;
  docs_total: number;
}

export interface BusquedaPostulanteItem extends PostulanteResponse {
  id_programa_version_edicion: number;
  programa: string;
  tipo_programa: string;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  edicion_estado: string | null;
}

export interface TipoProgramaResponse {
  id_tipo_programa: number;
  nombre: string;
  estado: string;
  cupo_minimo: number | null;
  duracion_minima_dias: number | null;
  modalidades: { id_modalidad_academica: number; nombre_modalidad: string }[];
  created_at: string;
  updated_at: string;
}

export interface ProgramaResponse {
  id_programa: number;
  nombre_programa: string;
  tipo_programa: TipoProgramaResponse;
  foto: string | null;
}

export interface ProgramaVersionResponse {
  id_programa_version: number;
  version: number;
  foto: string | null;
  programa: ProgramaResponse;
}

export interface ProgramaVersionEdicionResponse {
  id_programa_version_edicion: number;
  edicion: number;
  semestre: number | null;
  anio: number | null;
  estado: string;
  es_historico?: boolean;
  modalidad: string;
  precio: number | null;
  programa_version: ProgramaVersionResponse;
  created_at: string;
}

export interface HistorialBecaItem {
  id_historial: number;
  tipo_movimiento: 'beca_perdida' | 'beca_anulada' | 'beca_reactivada';
  motivo: string | null;
  usuario: string | null;
  comprobante_url: string | null;
  fecha: string;
}
