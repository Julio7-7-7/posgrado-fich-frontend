export type GeneroDocente = 'masculino' | 'femenino';
export type ExpedidoDocente = 'LP' | 'CB' | 'SC' | 'CH' | 'OR' | 'PT' | 'TJ' | 'BN' | 'PD';
export type GradoDocente = 'Dr.' | 'MSc.' | 'Mg.' | 'Esp.' | 'Ing.' | 'Lic.' | 'Otro';
export type EstadoDocente = 'activo' | 'inactivo';

export interface Docente {
  id_docente: number;
  id_persona: number;
  id_usuario: number | null;
  ci: string;
  nombre: string;
  apellido: string;
  genero: GeneroDocente | null;
  expedido: ExpedidoDocente | null;
  grado: GradoDocente | null;
  titulo: string | null;
  correo: string;
  celular: string | null;
  estado: EstadoDocente;
  tiene_modulos_activos: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocenteCreate {
  ci: string;
  nombre: string;
  apellido: string;
  genero: GeneroDocente | null;
  expedido: ExpedidoDocente | null;
  grado: GradoDocente | null;
  titulo: string | null;
  correo: string;
  celular: string | null;
  estado: EstadoDocente;
  confirmar_vinculo?: boolean;
}

export interface DocenteBuscarResponse {
  id_usuario: number | null;
  email: string;
  ci: string | null;
  expedido: string | null;
  nombre: string | null;
  apellido: string | null;
  genero: string | null;
  celular: string | null;
  roles: string[];
  es_docente: boolean;
  id_docente: number | null;
}
