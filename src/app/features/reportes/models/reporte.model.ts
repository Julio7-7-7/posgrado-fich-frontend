export interface OpcionPrograma {
  id_programa: number;
  nombre: string;
  versiones: OpcionVersion[];
}

export interface OpcionVersion {
  id_programa_version: number;
  version: number;
  ediciones: OpcionEdicion[];
}

export interface OpcionEdicion {
  id_programa_version_edicion: number;
  edicion: number;
  anio: number;
  semestre: number;
  modalidad: string;
  estado: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
}

/** Cabecera plana de edición, con los ids que permiten cascadear programa → versión → edición. */
export interface EdicionReporte {
  id_programa_version_edicion: number;
  id_programa_version: number;
  id_programa: number | null;
  programa: string;
  version: number | null;
  edicion: number;
  anio: number;
  semestre: number;
  modalidad: string;
  estado: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
}

export interface OpcionCarrera {
  id_carrera: number;
  nombre: string;
  codigo: string | null;
}

export interface OpcionModalidad {
  id_modalidad_academica: number;
  nombre: string;
}

export interface OpcionesReportes {
  programas: OpcionPrograma[];
  carreras: OpcionCarrera[];
  modalidades: OpcionModalidad[];
  ediciones: EdicionReporte[];
}

export type PeriodoPreset = 'anual' | 'semestral' | 'rango';

export interface ReporteFiltros {
  periodo: PeriodoPreset;
  anio: number;
  semestre: 1 | 2;
  desde: Date;
  hasta: Date;
  id_carrera: number | null;
  id_modalidad_academica: number | null;
  id_programa: number | null;
  id_version: number | null;
  id_edicion: number | null;
}

export interface ReporteParams {
  desde: string;
  hasta: string;
  id_carrera?: number | null;
  id_modalidad_academica?: number | null;
  id_programa?: number | null;
  id_version?: number | null;
  id_edicion?: number | null;
}

export function filtrosIniciales(): ReporteFiltros {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const semestre: 1 | 2 = hoy.getMonth() < 6 ? 1 : 2;
  return {
    periodo: 'anual',
    anio,
    semestre,
    desde: new Date(anio, 0, 1),
    hasta: new Date(anio, 11, 31, 23, 59, 59),
    id_carrera: null,
    id_modalidad_academica: null,
    id_programa: null,
    id_version: null,
    id_edicion: null,
  };
}

export function aIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function aParams(f: ReporteFiltros): ReporteParams {
  return {
    desde: aIso(f.desde),
    hasta: aIso(f.hasta),
    id_carrera: f.id_carrera,
    id_modalidad_academica: f.id_modalidad_academica,
    id_programa: f.id_programa,
    id_version: f.id_version,
    id_edicion: f.id_edicion,
  };
}

/** Rango que corresponde al preset de periodo (sin tocar los filtros de segmento). */
export function rangoPreset(f: ReporteFiltros): { desde: Date; hasta: Date } {
  if (f.periodo === 'anual') {
    return { desde: new Date(f.anio, 0, 1), hasta: new Date(f.anio, 11, 31, 23, 59, 59) };
  }
  if (f.periodo === 'semestral') {
    const inicio = f.semestre === 1 ? 0 : 6;
    const fin = f.semestre === 1 ? 5 : 11;
    return { desde: new Date(f.anio, inicio, 1), hasta: new Date(f.anio, fin, 31, 23, 59, 59) };
  }
  return { desde: f.desde, hasta: f.hasta };
}

/** Segmento programa→versión→edición que una sección puede usar para pisar el filtro global. */
export interface SegmentoFiltro {
  id_programa: number | null;
  id_version: number | null;
  id_edicion: number | null;
}

export function segmentoVacio(): SegmentoFiltro {
  return { id_programa: null, id_version: null, id_edicion: null };
}

export function segmentoActivo(s: SegmentoFiltro): boolean {
  return s.id_programa !== null || s.id_version !== null || s.id_edicion !== null;
}

/** Params del filtro global, con el segmento de programa/versión/edición de una sección pisando al global si está activo. */
export function aParamsConSegmento(f: ReporteFiltros, segmento: SegmentoFiltro): ReporteParams {
  const base = aParams(f);
  if (!segmentoActivo(segmento)) return base;
  return {
    ...base,
    id_programa: segmento.id_programa,
    id_version: segmento.id_version,
    id_edicion: segmento.id_edicion,
  };
}

/** Quita los filtros en `null` para no mandarlos como `?id_carrera=null`. */
export function paramsLimpios(params: ReporteParams): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') out[k] = v as string | number;
  }
  return out;
}

export interface SeriePunto {
  periodo: string;
  monto?: number;
  cantidad?: number;
}

export interface PorPrograma {
  programa: string;
  monto?: number;
  deuda?: number;
  cantidad?: number;
  retirados?: number;
  graduados?: number;
}

export interface Ingresos {
  total: number;
  por_mes: SeriePunto[];
  por_programa: PorPrograma[];
}

export interface Deudor {
  id_detalle_programa_alumno: number;
  id_alumno: number;
  nombre: string;
  apellido: string;
  ci: string | null;
  celular: string | null;
  correo: string | null;
  carrera: string | null;
  programa: string;
  estado: string;
  saldo: number;
}

export interface DeudoresGrupo {
  carrera: string;
  deuda: number;
  cantidad: number;
  deudores: Deudor[];
}

export interface FiltroAplicado {
  id_carrera: number | null;
  id_modalidad_academica: number | null;
  id_programa: number | null;
  id_version: number | null;
  id_edicion: number | null;
}

export interface ReporteBase {
  desde: string;
  hasta: string;
  filtro: FiltroAplicado;
}

export interface ReporteIngresos extends ReporteBase {
  ingresos: Ingresos;
}

export interface ReporteDeuda extends ReporteBase {
  deuda: {
    total: number;
    cantidad_deudores: number;
    por_programa: PorPrograma[];
  };
  deudores_por_carrera: DeudoresGrupo[];
}

export interface ReporteDeudores extends ReporteBase {
  deudores: Deudor[];
}

export interface EstadoPoblacion {
  estado: string;
  label: string;
  cantidad: number;
}

export interface ReportePoblacion extends ReporteBase {
  total: number;
  por_estado: EstadoPoblacion[];
  incorporaciones: number;
  egresados: {
    educacion_continua: number;
    profesionales: number;
    total: number;
  };
  por_programa: PorPrograma[];
  evolucion: SeriePunto[];
}

export interface ClasificacionNota {
  clasificacion: string;
  cantidad: number;
}

export interface ModuloRendimiento {
  id_detalle_programa_modulo: number;
  orden: number;
  nombre: string;
  promedio: number;
  cantidad: number;
  aprobados: number;
  reprobados: number;
}

export interface ReporteRendimiento extends ReporteBase {
  total_notas: number;
  promedio_general: number;
  por_clasificacion: ClasificacionNota[];
  por_modulo: ModuloRendimiento[];
  aprobados: number;
  reprobados: number;
}
