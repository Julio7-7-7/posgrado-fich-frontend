export interface ProfileInfo {
  type: string;
  id: number;
  nombre: string;
}

export interface UserAdminResponse {
  id_usuario: number;
  email: string;
  activo: boolean;
  roles: string[];
  id_roles: number[];
  perfiles: ProfileInfo[];
  password_inicial?: string | null;
  cuenta_reutilizada?: boolean;
  created_at: string;
  ci?: string | null;
  nombre?: string | null;
  apellido?: string | null;
  celular?: string | null;
  numero_registro?: string | null;
  fecha_nacimiento?: string | null;
  genero?: string | null;
  pasaporte?: string | null;
  direccion?: string | null;
  cargo?: string | null;
  expedido?: string | null;
  grado?: string | null;
  titulo?: string | null;
}

export interface UserAdminCreate {
  email: string;
  tipo_persona: 'alumno' | 'docente' | 'administrativo';
  roles: number[];
  ci: string;
  nombre: string;
  apellido: string;
  celular?: string | null;
  pasaporte?: string | null;
  direccion?: string | null;
  cargo?: string | null;
  numero_registro?: string | null;
  fecha_nacimiento?: string | null;
  genero?: string | null;
  expedido?: string | null;
  grado?: string | null;
  titulo?: string | null;
}

export interface UserAdminUpdate {
  email?: string | null;
  password?: string | null;
  ci?: string | null;
  nombre?: string | null;
  apellido?: string | null;
  celular?: string | null;
  pasaporte?: string | null;
  direccion?: string | null;
  numero_registro?: string | null;
  fecha_nacimiento?: string | null;
  genero?: string | null;
  cargo?: string | null;
  expedido?: string | null;
  grado?: string | null;
  titulo?: string | null;
}

export interface UserUpdateRoles {
  roles: number[];
}

export interface PaginatedUsersResponse {
  items: UserAdminResponse[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

export type TipoPersona = 'alumno' | 'docente' | 'administrativo';

export interface PersonaCombinada {
  tipo: TipoPersona;
  id_persona: number;
  ci: string | null;
  pasaporte: string | null;
  correo: string | null;
  nombre: string | null;
  apellido: string | null;
  celular: string | null;
  cargo: string | null;
  grado: string | null;
  titulo: string | null;
  estado: string | null;
  id_usuario: number | null;
  email_login: string | null;
  activo: boolean | null;
  roles: string[];
}

export interface PaginatedPersonasResponse {
  items: PersonaCombinada[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

export interface AsignarCredenciales {
  tipo: TipoPersona;
  id_persona: number;
  roles: number[];
  email?: string | null;
}
