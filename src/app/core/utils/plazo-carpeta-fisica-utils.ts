export type EscalaPlazoCarpetaFisica = 'verde' | 'amarillo' | 'naranja' | 'rojo';

// Escala por % restante del plazo total (no por umbral fijo de días, para
// que escale igual con un plazo de 5 días hábiles o de 30): >66% verde,
// 33-66% amarillo, 0-33% naranja, vencido (negativo) rojo.
export function escalaPlazoCarpetaFisica(diasRestantes: number, diasTotales: number): EscalaPlazoCarpetaFisica {
  if (diasRestantes < 0) return 'rojo';
  const pctRestante = diasTotales > 0 ? diasRestantes / diasTotales : 0;
  if (pctRestante > 2 / 3) return 'verde';
  if (pctRestante > 1 / 3) return 'amarillo';
  return 'naranja';
}
