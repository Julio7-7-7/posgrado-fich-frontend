export interface PersonaNombre {
  nombre?: string | null;
  apellido?: string | null;
}

function normalizarParte(v: string | null | undefined): string {
  return (v || '').trim().replace(/\s+/g, ' ');
}

function sinAcentos(v: string): string {
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function nombreCompleto(p: PersonaNombre | null | undefined): string {
  if (!p) return '';
  const apellido = normalizarParte(p.apellido);
  const nombre = normalizarParte(p.nombre);
  return [apellido, nombre].filter(Boolean).join(' ');
}

export function nombreApellido(p: PersonaNombre | null | undefined): string {
  if (!p) return '';
  const apellido = normalizarParte(p.apellido);
  const nombre = normalizarParte(p.nombre);
  return [nombre, apellido].filter(Boolean).join(' ');
}

export function coincideNombre(p: PersonaNombre | null | undefined, q: string): boolean {
  const qn = sinAcentos(q);
  if (!qn) return true;
  if (!p) return false;
  const apellido = normalizarParte(p.apellido);
  const nombre = normalizarParte(p.nombre);
  return [apellido, nombre, nombreCompleto(p), nombreApellido(p)]
    .filter(Boolean)
    .some(s => sinAcentos(s).includes(qn));
}

export function inicialesNombre(p: PersonaNombre | null | undefined): string {
  if (!p) return '??';
  const apellido = normalizarParte(p.apellido);
  const nombre = normalizarParte(p.nombre);
  const a = apellido ? apellido[0] : '';
  const n = nombre ? nombre[0] : '';
  const ini = (n + a).toUpperCase();
  return ini || '??';
}