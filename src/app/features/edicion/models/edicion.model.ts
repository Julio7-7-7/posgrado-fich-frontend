import { ProgramaVersion } from '../../programa-version/models/programa-version.model';

export type ModalidadType = 'presencial' | 'virtual' | 'semipresencial';

export interface DisposicionHorasAncla {
  id_disposicion_horas: number;
  horas_totales_por_credito: number;
  creditos_minimos: number;
  dias_minimos_modulo: number;
}

export interface TramoEscalaAncla {
  id_tramo: number;
  nombre: string;
  nota_tope: number | null;
  color_token: string;
  orden: number;
}

export interface EscalaCalificacionAncla {
  id_escala_calificacion: number;
  vigencia_inicio: string;
  tramos: TramoEscalaAncla[];
}

export interface PlazoCalificacionAncla {
  id_plazo_calificacion: number;
  dias_habiles_plazo: number;
}

export interface ProgramaVersionEdicion {
  id_programa_version_edicion: number;
  id_programa_version: number;
  modalidad: ModalidadType;
  edicion: number;
  semestre: number;
  anio: number;
  gestion: string;
  es_historico: boolean;
  estado: 'programado' | 'en_curso' | 'reprogramado' | 'finalizado';
  fecha_inicio: string | null;
  fecha_fin: string | null;
  cupo_maximo: number | null;
  descripcion: string | null;
  precio: number | null;
  matricula: number | null;
  programa_version: ProgramaVersion;
  id_escala_calificacion: number | null;
  id_disposicion_horas: number | null;
  id_plazo_calificacion: number | null;
  escala_calificacion: EscalaCalificacionAncla | null;
  disposicion_horas: DisposicionHorasAncla | null;
  plazo_calificacion: PlazoCalificacionAncla | null;
  created_at: string;
  updated_at: string;
}

export interface ProgramaVersionEdicionCreate {
  id_programa_version: number;
  modalidad: ModalidadType;
  semestre?: number | null;
  anio?: number | null;
  es_historico?: boolean;
  edicion?: number | null;
  estado?: 'programado' | 'en_curso' | 'reprogramado' | 'finalizado';
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  cupo_maximo?: number | null;
  descripcion?: string | null;
  precio?: number | null;
  matricula?: number | null;
}

export interface PaginatedProgramaVersionEdicion {
  items: ProgramaVersionEdicion[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}
