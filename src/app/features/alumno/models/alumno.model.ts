export type GeneroAlumno = 'masculino' | 'femenino' | 'otro';

export interface Alumno {
  id_alumno: number;
  ci: string | null;
  pasaporte: string | null;
  numero_registro?: string | null;
  expedido?: string | null;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string | null;
  genero: GeneroAlumno | null;
  celular: string | null;
  correo: string;
  direccion: string | null;
  created_at: string;
  updated_at: string;
}

export interface AlumnoBuscarResponse {
  id_usuario: number | null;
  email: string;
  ci: string | null;
  pasaporte: string | null;
  expedido: string | null;
  nombre: string | null;
  apellido: string | null;
  fecha_nacimiento: string | null;
  genero: string | null;
  celular: string | null;
  direccion: string | null;
  roles: string[];
  es_alumno: boolean;
  id_alumno: number | null;
}

export interface AlumnoUpdate {
  ci?: string | null;
  pasaporte?: string | null;
  numero_registro?: string | null;
  expedido?: string | null;
  nombre?: string;
  apellido?: string;
  fecha_nacimiento?: string | null;
  genero?: GeneroAlumno | null;
  celular?: string | null;
  correo?: string;
  direccion?: string | null;
}
