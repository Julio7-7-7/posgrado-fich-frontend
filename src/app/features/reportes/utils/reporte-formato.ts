import { EdicionReporte, OpcionesReportes, ReporteFiltros } from '../models/reporte.model';

export const CLASIF_COLORS: Record<string, string> = {
  sobresaliente: '#4338ca',
  distinguido: '#047857',
  bueno: '#0369a1',
  suficiente: '#b45309',
  insuficiente: '#b91c1c',
  abandono: '#64748b',
};

export const ESTADO_POB_COLORS: Record<string, string> = {
  inscrito: '#1e3a8a',
  incorporado: '#0e7490',
  finalizado: '#047857',
  graduado: '#4338ca',
  retirado: '#b45309',
  abandono: '#64748b',
};

const NOMBRES_CLASIF: Record<string, string> = {
  sobresaliente: 'Sobresaliente',
  distinguido: 'Distinguido',
  bueno: 'Bueno',
  suficiente: 'Suficiente',
  insuficiente: 'Insuficiente',
  abandono: 'Abandono',
};

export function nombreClasif(c: string): string {
  return NOMBRES_CLASIF[c] ?? c;
}

export function colorClasif(c: string): string {
  return CLASIF_COLORS[c] ?? '#94a3b8';
}

export function fmtBs(v: number | undefined | null): string {
  const n = Number(v ?? 0);
  return `Bs ${n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtEntero(v: number | undefined | null): string {
  return new Intl.NumberFormat('es-BO').format(Number(v ?? 0));
}

export function fmtFecha(iso: string | undefined | null): string {
  if (!iso) return '—';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

export function fmtDecimal(v: number | undefined | null, decimas = 2): string {
  return Number(v ?? 0).toLocaleString('es-BO', {
    minimumFractionDigits: decimas,
    maximumFractionDigits: decimas,
  });
}

export function etiquetaEdicion(e: EdicionReporte): string {
  return `${e.programa} · V${e.version ?? 1} · ${e.edicion}ª · ${e.anio}-${e.semestre === 1 ? '1S' : '2S'}`;
}

export function mesesDisponibles(ediciones: EdicionReporte[]): number[] {
  const anios = new Set(ediciones.map(e => e.anio));
  return [...anios].sort((a, b) => b - a);
}

/** Texto legible de los filtros activos, para el subtítulo del header y del impreso. */
export function descripcionFiltros(
  f: ReporteFiltros,
  opciones: OpcionesReportes | null,
): string {
  const partes: string[] = [];
  if (f.id_carrera) {
    partes.push(`Carrera: ${opciones?.carreras.find(c => c.id_carrera === f.id_carrera)?.nombre ?? ''}`);
  }
  if (f.id_modalidad_academica) {
    partes.push(
      `Modalidad: ${opciones?.modalidades.find(m => m.id_modalidad_academica === f.id_modalidad_academica)?.nombre ?? ''}`,
    );
  }
  if (f.id_edicion) {
    partes.push(`Edición: ${opciones?.ediciones.find(e => e.id_programa_version_edicion === f.id_edicion)?.edicion ?? ''}`);
  } else if (f.id_version) {
    partes.push(`Versión: ${f.id_version}`);
  } else if (f.id_programa) {
    partes.push(`Programa: ${opciones?.programas.find(p => p.id_programa === f.id_programa)?.nombre ?? ''}`);
  }
  return partes.filter(p => !p.endsWith(': ')).join(' · ');
}
