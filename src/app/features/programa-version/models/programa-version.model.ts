import { Programa } from '../../programa/models/programa.model';

export interface ProgramaVersion {
  id_programa_version: number;
  id_programa: number;
  codigo_version: string | null;
  version: number;
  codigo_compuesto: string | null;
  descripcion: string | null;
  foto: string | null;
  vigente: boolean;
  estado: 'activo' | 'inactivo';
  programa: Programa;
  ediciones_count: number;
  ediciones_total: number;
  horas_totales: number;
  creditos_totales: number;
  created_at: string;
  updated_at: string;
}

export interface ProgramaVersionCreate {
  id_programa: number;
  codigo_version: string;
  descripcion: string | null;
  foto?: string | null;
  vigente?: boolean;
  estado?: 'activo' | 'inactivo';
}

export interface PaginatedProgramaVersion {
  items: ProgramaVersion[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}
