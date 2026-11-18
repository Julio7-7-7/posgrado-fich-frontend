export interface PlantillaCompromisoPago {
  id_plantilla_compromiso_pago: number;
  id_tipo_programa: number;
  tipo_programa_nombre: string;
  id_tipo_descuento: number | null;
  tipo_descuento_nombre: string | null;
  nombre: string;
  contenido_html: string;
  estado: 'activo' | 'inactivo';
  created_at: string;
  updated_at: string;
}

export interface PlantillaCompromisoPagoCreate {
  id_tipo_programa: number;
  id_tipo_descuento: number | null;
  nombre: string;
  contenido_html: string;
}

export interface PlantillaCompromisoPagoUpdate {
  nombre?: string;
  contenido_html?: string;
  estado?: 'activo' | 'inactivo';
}

export interface ContextoMerge {
  campos: Record<string, string>;
  id_plantilla_sugerida: number | null;
  contenido_sugerido: string | null;
  id_compromiso_pago_existente: number | null;
}

export interface CompromisoPago {
  id_compromiso_pago: number;
  id_detalle_programa_alumno: number;
  alumno_nombre: string;
  programa_nombre: string;
  estado: 'vigente' | 'anulado';
  motivo_anulacion: string | null;
  numero_version_actual: number;
  contenido_html: string;
  created_at: string;
  updated_at: string;
}

export interface CompromisoPagoVersion {
  id_compromiso_pago_version: number;
  numero_version: number;
  contenido_html: string;
  id_usuario: number;
  usuario_nombre: string;
  created_at: string;
}

export const CAMPOS_FUSION: { token: string; etiqueta: string }[] = [
  { token: 'alumno_nombre_completo', etiqueta: 'Nombre del alumno' },
  { token: 'alumno_ci', etiqueta: 'CI del alumno' },
  { token: 'alumno_numero_registro', etiqueta: 'Número de registro' },
  { token: 'programa_nombre', etiqueta: 'Nombre del programa' },
  { token: 'programa_version', etiqueta: 'Versión' },
  { token: 'programa_edicion', etiqueta: 'Edición' },
  { token: 'programa_anio', etiqueta: 'Año' },
  { token: 'programa_carrera', etiqueta: 'Carrera' },
  { token: 'descuento_nombre', etiqueta: 'Nombre del descuento' },
  { token: 'descuento_porcentaje', etiqueta: '% de descuento' },
  { token: 'descuento_numero_formulario', etiqueta: 'N° de formulario de descuento' },
  { token: 'pago_precio', etiqueta: 'Precio del programa (sin descuento)' },
  { token: 'pago_matricula', etiqueta: 'Matrícula' },
  { token: 'pago_monto_con_descuento', etiqueta: 'Monto con descuento aplicado' },
  { token: 'pago_numero_cuotas', etiqueta: 'Número de cuotas' },
  { token: 'pago_monto_cuota', etiqueta: 'Monto por cuota' },
  { token: 'fecha_hoy', etiqueta: 'Fecha de hoy' },
];
