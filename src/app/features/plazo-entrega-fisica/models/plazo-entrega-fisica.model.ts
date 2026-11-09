export interface PlazoEntregaFisica {
  id_plazo_entrega_fisica: number;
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

export interface PlazoEntregaFisicaCreate {
  id_tipo_programa: number;
  dias_habiles_plazo: number;
  motivo?: string | null;
}

export interface PlazoEntregaFisicaAplicarTodosRequest {
  dias_habiles_plazo: number;
  motivo?: string | null;
}
