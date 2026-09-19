export interface InscripcionHistoricoAlumno {
  ci?: string | null;
  pasaporte?: string | null;
  numero_registro?: string | null;
  nombre: string;
  apellido: string;
  correo: string;
  celular?: string | null;
  fecha_nacimiento?: string | null;
  genero?: 'masculino' | 'femenino' | null;
  direccion?: string | null;
}

export type EstadoInscripcionHistorico = 'inscrito' | 'finalizado';

export interface InscripcionHistoricoRequest {
  id_programa_version_edicion: number;
  id_modalidad_academica: number;
  id_carrera?: number | null;
  numero_titulo_provision?: string | null;
  fecha_inscripcion: string | null;
  estado: EstadoInscripcionHistorico;
  alumno: InscripcionHistoricoAlumno;
}

export interface PagoHistoricoRequest {
  monto_total: number;
  fecha_pago: string | null;
}