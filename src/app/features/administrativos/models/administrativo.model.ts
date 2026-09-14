export type EstadoAdministrativo = 'activo' | 'inactivo';

export interface Administrativo {
  id_administrativo: number;
  ci: string;
  extension: string | null;
  nombre: string;
  apellido: string;
  cargo: string | null;
  correo: string;
  celular: string | null;
  estado: EstadoAdministrativo;
  roles: string[];
  usuario_creado?: boolean;
  email_login?: string | null;
  password_inicial?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdministrativoCreate {
  ci: string;
  extension?: string | null;
  nombre: string;
  apellido: string;
  correo: string;
  celular: string | null;
  cargo?: string | null;
  estado: EstadoAdministrativo;
  roles?: number[];
  id_usuario?: number | null;
}

export interface PersonaAdministrativoBuscar {
  id_usuario: number;
  email: string;
  ci: string | null;
  extension: string | null;
  nombre: string | null;
  apellido: string | null;
  celular: string | null;
  roles: string[];
  es_administrativo: boolean;
  id_administrativo: number | null;
}