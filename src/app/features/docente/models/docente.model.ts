export type GeneroDocente = 'masculino' | 'femenino';
export type ExtensionDocente = 'LP' | 'CB' | 'SC' | 'CH' | 'OR' | 'PT' | 'TRJ' | 'BN' | 'PD';
export type GradoDocente = 'Dr.' | 'MSc.' | 'Mg.' | 'Esp.' | 'Ing.' | 'Lic.' | 'Otro';
export type EstadoDocente = 'activo' | 'inactivo';

export interface Docente {
  id_docente: number;
  ci: string;
  nombre: string;
  apellido: string;
  genero: GeneroDocente | null;
  extension: ExtensionDocente | null;
  grado: GradoDocente | null;
  titulo: string | null;
  correo: string;
  celular: string | null;
  estado: EstadoDocente;
  tiene_modulos_activos: boolean;
  usuario_creado?: boolean;
  email_login?: string | null;
  password_inicial?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocenteCreate {
  ci: string;
  nombre: string;
  apellido: string;
  genero: GeneroDocente | null;
  extension: ExtensionDocente | null;
  grado: GradoDocente | null;
  titulo: string | null;
  correo: string;
  celular: string | null;
  estado: EstadoDocente;
  id_usuario?: number | null;
}

export interface PersonaDocenteBuscar {
  id_usuario: number;
  email: string;
  ci: string | null;
  nombre: string | null;
  apellido: string | null;
  genero: string | null;
  celular: string | null;
  roles: string[];
  es_docente: boolean;
  id_docente: number | null;
}
