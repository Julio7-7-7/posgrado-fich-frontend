export interface DisposicionHoras {
  id_disposicion_horas: number;
  id_tipo_programa: number;
  horas_totales_por_credito: number;
  creditos_minimos: number;
  dias_minimos_modulo: number;
  motivo: string | null;
  estado: 'activo' | 'inactivo';
  creado_por_id_usuario: number | null;
  created_at: string;
}

export interface DisposicionHorasCreate {
  id_tipo_programa: number;
  horas_totales_por_credito: number;
  creditos_minimos: number;
  dias_minimos_modulo: number;
  motivo?: string | null;
}
