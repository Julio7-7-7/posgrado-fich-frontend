import type { Alumno } from './alumno.model';
import type { ModalidadAcademica } from './modalidad-academica.model';
import type { ProgramaVersionEdicion } from '../../edicion/models/edicion.model';
import type { TipoDescuento } from './tipo-descuento.model';

export type EstadoDetalleAlumno =
  | 'postulante' | 'observado' | 'inscrito' | 'incorporado'
  | 'finalizado' | 'graduado' | 'retirado';

export interface ControlDocumentacionAlumno {
  id_control_documentacion: number;
  id_requisito: number;
  id_detalle_programa_alumno: number;
  url_documento: string | null;
  estado: string;
  fecha_entrega: string | null;
  fecha_revision: string | null;
  observaciones: string | null;
  requisito: {
    id_requisito: number;
    nombre: string;
    descripcion: string | null;
    imagen_url: string | null;
    estado: string;
  };
  created_at: string;
  updated_at: string;
}

export interface DetalleProgramaAlumno {
  id_detalle_programa_alumno: number;
  id_programa_version_edicion: number;
  id_alumno: number;
  id_modalidad_academica: number;
  id_carrera?: number | null;
  id_tipo_descuento: number | null;
  descuento_aplicado: number;
  estado: EstadoDetalleAlumno;
  modulo_inicio: number;
  es_incorporacion: boolean;
  numero_titulo_provision: string | null;
  numero_formulario_descuento: string | null;
  fecha_inscripcion: string | null;
  alumno: Alumno;
  modalidad_academica: ModalidadAcademica;
  programa_version_edicion: ProgramaVersionEdicion;
  tipo_descuento: TipoDescuento | null;
  control_documentacion: ControlDocumentacionAlumno[];
  inscripcion_confirmada: boolean;
  beca_confirmada: boolean;
  fecha_confirmacion_inscripcion: string | null;
  carpeta_fisica_recibida: boolean;
  fecha_recepcion_carpeta: string | null;
  fecha_limite_carpeta_fisica: string | null;
  dias_restantes_carpeta_fisica: number | null;
  dias_totales_plazo_carpeta_fisica: number | null;
  created_at: string;
  updated_at: string;
}

export interface AutoInscribirRequest {
  id_programa_version_edicion: number;
  id_modalidad_academica: number;
  id_tipo_descuento?: number | null;
  id_carrera?: number | null;
  numero_registro?: string | null;
  numero_titulo_provision?: string | null;
  numero_formulario_descuento?: string | null;
  modulo_inicio?: number;
}
