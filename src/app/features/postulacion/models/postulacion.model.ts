import { DocumentoSolicitud } from '../../alumno/models/solicitud-incorporacion.model';

export interface PostulacionCreate {
  email: string;
  ci: string | null;
  pasaporte: string | null;
  nombre: string;
  apellido: string;
  numero_registro: string | null;
  expedido: string | null;
  fecha_nacimiento: string | null;
  genero: string | null;
  celular: string | null;
  direccion: string | null;
  honeypot: string;
  turnstile_token: string | null;
  id_programa_version_edicion: number;
  id_modalidad_academica: number;
  id_carrera: number | null;
  id_tipo_descuento: number | null;
  motivo: string | null;
}

export interface PostulacionResponse {
  id_solicitud: number;
  token: string;
  estado: string;
  docs_completados: number;
  docs_total: number;
  documentos: DocumentoSolicitud[];
}
