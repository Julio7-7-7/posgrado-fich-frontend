import { Docente } from '../../docente/models/docente.model';

export type ContratacionEstado = 'pendiente' | 'formalizado' | 'truncado';

export interface ContratacionDocente {
  id_contratacion: number;
  id_docente: number;
  id_detalle_modulo: number;
  monto: number | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  estado: ContratacionEstado;
  codigo_oferta: string | null;
  docente: Docente;
  id_programa: number;
  programa_nombre: string;
  modulo_sigla: string;
  modulo_nombre: string;
  id_programa_version: number;
  version: number;
  id_programa_version_edicion: number;
  edicion: number;
  anio: number;
  semestre: number;
  created_at: string;
  updated_at: string;
}

export interface ContratacionCreate {
  id_docente: number;
  id_detalle_modulo: number;
  monto?: number | null;
}

export interface ContratacionUpdate {
  monto?: number | null;
  codigo_oferta?: string | null;
}

export interface ControlDocContratacion {
  id_control_doc_contratacion: number;
  id_contratacion: number;
  id_requisito: number;
  url_documento: string | null;
  numero_cite: string | null;
  estado: 'pendiente' | 'entregado' | 'aceptado' | 'rechazado';
  notas: string | null;
  fecha_entrega: string | null;
  requisito_nombre: string;
  revisado_por?: string | null;
  revisado_por_id_usuario?: number | null;
  fecha_revision?: string | null;
  created_at: string;
  updated_at: string;
}
