export interface Carrera {
  id_carrera: number;
  nombre: string;
  codigo: string | null;
  plan: string | null;
  sigla: string | null;
  descripcion: string | null;
  estado: 'activo' | 'inactivo';
  created_at: string;
  updated_at: string;
}

export interface CarreraCreate {
  nombre: string;
  codigo: string;
  plan: string;
  sigla?: string | null;
  descripcion?: string | null;
}

export interface CarreraUpdate {
  nombre?: string;
  codigo?: string | null;
  plan?: string | null;
  sigla?: string | null;
  descripcion?: string | null;
}