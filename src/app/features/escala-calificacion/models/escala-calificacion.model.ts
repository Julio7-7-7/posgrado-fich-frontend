export type ColorToken = 'danger' | 'warning' | 'info' | 'primary' | 'success' | 'neutral';

export const COLOR_TOKENS: { value: ColorToken; label: string }[] = [
  { value: 'danger', label: 'Rojo' },
  { value: 'warning', label: 'Ámbar' },
  { value: 'info', label: 'Celeste' },
  { value: 'primary', label: 'Índigo' },
  { value: 'success', label: 'Verde' },
  { value: 'neutral', label: 'Gris' },
];

export interface Tramo {
  id_tramo: number;
  nombre: string;
  nota_tope: number | null;
  color_token: ColorToken;
  orden: number;
}

export interface TramoCreate {
  nombre: string;
  nota_tope: number | null;
  color_token: ColorToken;
  orden: number;
}

export interface EscalaCalificacion {
  id_escala_calificacion: number;
  id_tipo_programa: number;
  vigencia_inicio: string;
  vigencia_fin: string | null;
  estado: 'activo' | 'inactivo';
  creado_por_id_usuario: number | null;
  creado_por_nombre: string | null;
  desactivado_por_id_usuario: number | null;
  desactivado_por_nombre: string | null;
  created_at: string;
  tramos: Tramo[];
}

export interface EscalaCalificacionCreate {
  id_tipo_programa: number;
  tramos: TramoCreate[];
  aplicar_a_todos?: boolean;
}
