const UNIDADES = [
  'cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
  'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco',
  'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve',
];

const DECENAS = ['', '', 'veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];

const CENTENAS = [
  'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos',
  'seiscientos', 'setecientos', 'ochocientos', 'novecientos',
];

function _clasificar(n: number): string {
  if (n >= 30 && n < 100) {
    const d = Math.floor(n / 10);
    const u = n % 10;
    return u === 0 ? DECENAS[d] : `${DECENAS[d]} y ${UNIDADES[u]}`;
  }
  return UNIDADES[n];
}

function _grupo(n: number): string {
  if (n >= 100) {
    const c = Math.floor(n / 100);
    const resto = n % 100;
    if (c === 1) return resto === 0 ? 'cien' : `ciento ${_clasificar(resto)}`;
    return resto === 0 ? CENTENAS[c - 1] : `${CENTENAS[c - 1]} ${_clasificar(resto)}`;
  }
  return _clasificar(n);
}

function _tresDigitos(n: number): string {
  n = Math.floor(Math.abs(n));
  const unidades = n % 1000;
  const miles = Math.floor(n / 1000) % 1000;
  const millones = Math.floor(n / 1_000_000) % 1000;
  const milesMillones = Math.floor(n / 1_000_000_000) % 1000;

  const partes: string[] = [];
  if (milesMillones > 0) partes.push(milesMillones === 1 ? 'mil millones' : `${_grupo(milesMillones)} mil millones`);
  if (millones > 0) {
    if (millones === 1) partes.push('un millón');
    else partes.push(_millonesLetras(millones));
  }
  if (miles > 0) {
    if (miles === 1) partes.push('mil');
    else partes.push(`${_grupo(miles)} mil`);
  }
  if (unidades > 0) {
    if (unidades === 1) partes.push('un');
    else partes.push(_grupo(unidades));
  }
  return partes.length ? partes.join(' ') : 'cero';
}

function _millonesLetras(n: number): string {
  const base = _grupo(n);
  return `${base} millones`;
}

/** Convierte un monto en bolivianos a su literal en español.
 *  - 200      → "Doscientos"
 *  - 4666.68  → "Cuatro mil seiscientos sesenta y seis con 68/100"
 *  - 15.5     → "Quince con 50/100"
 */
export function montoEnLetras(monto: number): string {
  const abs = Math.abs(monto);
  const entero = Math.floor(abs);
  const centavos = Math.round((abs - Math.floor(abs)) * 100);
  const texto = [_tresDigitos(entero)];
  if (centavos > 0) texto.push(`con ${String(centavos).padStart(2, '0')}/100`);
  return texto.join(' ').replace(/^./, (c) => c.toUpperCase());
}