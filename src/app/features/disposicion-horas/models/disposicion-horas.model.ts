export interface DisposicionHoras {
  id_disposicion_horas: number;
  id_tipo_programa: number;
  minutos_por_hora_academica: number;
  horas_academicas_por_credito: number;
  horas_academicas_minimas: number | null;
  motivo: string | null;
  estado: 'activo' | 'inactivo';
  creado_por_id_usuario: number | null;
  created_at: string;
}

export interface DisposicionHorasCreate {
  id_tipo_programa: number;
  minutos_por_hora_academica: number;
  horas_academicas_por_credito: number;
  horas_academicas_minimas?: number | null;
  motivo?: string | null;
}
