export type DuracionUnidad = 'dias' | 'semanas' | 'meses';

const FACTOR_DIAS: Record<DuracionUnidad, number> = {
  dias: 1, semanas: 7, meses: 30,
};

/** Convierte días a la unidad "más limpia" posible — si el valor es
 * múltiplo exacto de 30 se interpreta en meses, si no de 7 en semanas, y
 * si no en días crudos. La BD solo guarda duracion_minima_dias (no hay
 * unidad real persistida); esto reconstruye con qué unidad lo cargó la
 * persona, para mostrar "6 Meses" en vez de "180 días (≈6 meses)". */
export function duracionDesdeDias(dias: number): { valor: number; unidad: DuracionUnidad } {
  if (dias % 30 === 0) return { valor: dias / 30, unidad: 'meses' };
  if (dias % 7 === 0) return { valor: dias / 7, unidad: 'semanas' };
  return { valor: dias, unidad: 'dias' };
}

export function duracionADias(valor: number, unidad: DuracionUnidad): number {
  return Math.round(valor * FACTOR_DIAS[unidad]);
}

const UNIDAD_LABEL: Record<DuracionUnidad, { singular: string; plural: string }> = {
  dias: { singular: 'Día', plural: 'Días' },
  semanas: { singular: 'Semana', plural: 'Semanas' },
  meses: { singular: 'Mes', plural: 'Meses' },
};

export function duracionLabel(dias: number | null): string {
  if (!dias) return '---';
  const { valor, unidad } = duracionDesdeDias(dias);
  const label = UNIDAD_LABEL[unidad];
  return `${valor} ${valor === 1 ? label.singular : label.plural}`;
}
