import { PermisoResponse } from '../models/roles.model';

export interface PermisoGroup {
  prefix: string;
  label: string;
  permisos: PermisoResponse[];
}

const PREFIX_LABEL: Record<string, string> = {
  dashboard: 'Dashboard',
  programas: 'Programas',
  versiones: 'Versiones',
  ediciones: 'Ediciones',
  modulos: 'Módulos',
  programacion_modulo: 'Programación de Módulos',
  docentes: 'Docentes',
  contrataciones: 'Contrataciones',
  horarios: 'Horarios',
  alumnos: 'Alumnos',
  documentos: 'Documentación',
  pagos: 'Pagos',
  tipos_programa: 'Tipos de Programa',
  modalidades_academicas: 'Modalidades Académicas',
  requisitos: 'Requisitos',
  tipos_descuento: 'Tipos de Descuento',
  historial: 'Historial',
  notas: 'Notas',
  roles: 'Roles y Usuarios',
  usuarios: 'Roles y Usuarios',
};

export function agruparPermisos(permisos: PermisoResponse[]): PermisoGroup[] {
  const groups = new Map<string, PermisoResponse[]>();
  for (const p of permisos) {
    const prefix = p.codigo.split('.')[0];
    const key = PREFIX_LABEL[prefix] || prefix;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  return Array.from(groups.entries()).map(([label, items]) => ({
    prefix: label,
    label,
    permisos: items,
  }));
}
