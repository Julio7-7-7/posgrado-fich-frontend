export interface TipoSolicitud {
  id: number;
  codigo: string;
  label: string;
  icon: string;
}

export const TIPOS_SOLICITUD: TipoSolicitud[] = [
  { id: 1, codigo: 'incorporacion', label: 'Incorporación', icon: 'how_to_reg' },
  { id: 2, codigo: 'migracion', label: 'Migración', icon: 'swap_horiz' },
  { id: 3, codigo: 'reincorporacion', label: 'Reincorporación', icon: 'replay' },
];
