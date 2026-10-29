export interface PlazoCalificacion {
  id_plazo_calificacion: number;
  id_tipo_programa: number;
  dias_habiles_plazo: number;
  motivo: string | null;
  estado: 'activo' | 'inactivo';
  creado_por_id_usuario: number | null;
  creado_por_nombre: string | null;
  desactivado_por_id_usuario: number | null;
  desactivado_por_nombre: string | null;
  created_at: string;
  vigencia_fin: string | null;
}

export interface PlazoCalificacionCreate {
  id_tipo_programa: number;
  dias_habiles_plazo: number;
  motivo?: string | null;
}

export interface PlazoCalificacionAplicarTodosRequest {
  dias_habiles_plazo: number;
  motivo?: string | null;
}
