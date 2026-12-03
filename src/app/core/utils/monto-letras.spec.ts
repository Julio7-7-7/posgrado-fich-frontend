import { montoEnLetras } from './monto-letras';

describe('montoEnLetras', () => {
  it.each([
    [0, 'Cero'],
    [1, 'Un'],
    [15, 'Quince'],
    [21, 'Veintiuno'],
    [45, 'Cuarenta y cinco'],
    [100, 'Cien'],
    [101, 'Ciento un'],
    [200, 'Doscientos'],
    [1000, 'Mil'],
    [2500, 'Dos mil quinientos'],
    [1_000_000, 'Un millón'],
    [3_200_000, 'Tres millones doscientos mil'],
  ])('%d → %s', (monto, esperado) => {
    expect(montoEnLetras(monto)).toBe(esperado);
  });

  it('agrega los centavos en formato /100', () => {
    expect(montoEnLetras(4666.68)).toBe('Cuatro mil seiscientos sesenta y seis con 68/100');
    expect(montoEnLetras(15.5)).toBe('Quince con 50/100');
  });
});
