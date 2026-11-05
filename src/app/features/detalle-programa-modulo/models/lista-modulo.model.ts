import { AlumnoBasico } from '../../inscripciones/models/inscripcion-edicion.model';

export interface AlumnoListaModulo {
  id_detalle_programa_alumno: number;
  alumno: AlumnoBasico;
  pago_ok: boolean;
}

export interface ListaModuloGenerarResponse {
  id_lista_modulo: number;
  incluyo_no_pagados: boolean;
  cantidad_alumnos: number;
  created_at: string;
  alumnos: AlumnoListaModulo[];
  programa: string;
  programa_codigo: string | null;
  modulo_nombre: string;
  modulo_sigla: string;
  modulo_orden: number;
  edicion: number;
  generado_por: string | null;
}

export interface ListaModuloHistorialResponse {
  id_lista_modulo: number;
  incluyo_no_pagados: boolean;
  cantidad_alumnos: number;
  created_at: string;
  generado_por: string | null;
}
