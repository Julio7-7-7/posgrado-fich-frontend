export interface PermisoResponse {
  id_permiso: number;
  codigo: string;
  descripcion: string | null;
}

export interface RolResponse {
  id_rol: number;
  nombre: string;
  descripcion: string | null;
  estado: 'activo' | 'inactivo';
  created_at: string;
  updated_at: string;
  permisos: PermisoResponse[];
  advertencias?: string[];
}

/** Permiso -> lista de códigos de permiso que necesita para funcionar de
 * verdad (permiso_dependencias.py en el backend). Nunca se usa para
 * auto-marcar casillas — solo para avisar, la decisión es siempre manual. */
export type PermisoDependencias = Record<string, string[]>;

export interface RolCreate {
  nombre: string;
  descripcion?: string | null;
  permisos: number[];
}

export interface RolUpdate {
  nombre?: string;
  descripcion?: string | null;
  permisos?: number[];
}
