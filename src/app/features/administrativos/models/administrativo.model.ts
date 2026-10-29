export type EstadoAdministrativo = 'activo' | 'inactivo';

export interface Administrativo {
  id_administrativo: number;
  id_persona: number;
  id_usuario: number | null;
  ci: string;
  expedido: string | null;
  nombre: string;
  apellido: string;
  cargo: string | null;
  correo: string;
  celular: string | null;
  estado: EstadoAdministrativo;
  roles: string[];
  created_at: string;
  updated_at: string;
}

export interface AdministrativoCreate {
  ci: string;
  expedido?: string | null;
  nombre: string;
  apellido: string;
  correo: string;
  celular: string | null;
  cargo?: string | null;
  estado: EstadoAdministrativo;
  confirmar_vinculo?: boolean;
}

export interface AdministrativoBuscarResponse {
  id_usuario: number | null;
  email: string;
  ci: string | null;
  expedido: string | null;
  nombre: string | null;
  apellido: string | null;
  celular: string | null;
  roles: string[];
  es_administrativo: boolean;
  id_administrativo: number | null;
}