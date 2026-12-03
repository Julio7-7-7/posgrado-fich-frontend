import { FormControl } from '@angular/forms';
import { cumpleEdadMinima, edadEnAnios, edadMinimaValidator } from './edad-utils';

function haceAnios(anios: number, diasExtra = 0): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - anios);
  d.setDate(d.getDate() + diasExtra);
  return d;
}

describe('edad-utils', () => {
  it('calcula la edad cumplida', () => {
    expect(edadEnAnios(haceAnios(30))).toBe(30);
    expect(edadEnAnios(haceAnios(30, 1))).toBe(29); // cumple mañana
  });

  it('acepta un campo vacío (es opcional)', () => {
    expect(cumpleEdadMinima(null)).toBe(true);
  });

  it('rechaza fechas futuras, inválidas o menores a la edad mínima', () => {
    expect(cumpleEdadMinima(haceAnios(-1))).toBe(false);
    expect(cumpleEdadMinima('no-es-fecha')).toBe(false);
    expect(cumpleEdadMinima(haceAnios(10))).toBe(false);
    expect(cumpleEdadMinima(haceAnios(25))).toBe(true);
  });

  it('funciona como validador de formulario', () => {
    const control = new FormControl(haceAnios(5), edadMinimaValidator());
    expect(control.errors).toEqual({ edadMinima: true });
    control.setValue(haceAnios(20));
    expect(control.errors).toBeNull();
  });
});
