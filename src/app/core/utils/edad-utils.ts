import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const EDAD_MINIMA_ANIOS = 12;

function aDate(fecha: Date | string): Date {
  return typeof fecha === 'string' ? new Date(fecha + 'T12:00:00') : fecha;
}

export function edadEnAnios(fechaNacimiento: Date | string): number {
  const nacimiento = aDate(fechaNacimiento);
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const aunNoCumple = hoy.getMonth() < nacimiento.getMonth()
    || (hoy.getMonth() === nacimiento.getMonth() && hoy.getDate() < nacimiento.getDate());
  if (aunNoCumple) edad--;
  return edad;
}

/** Fecha válida, no futura, y que cumpla la edad mínima — null/undefined pasa (campo opcional). */
export function cumpleEdadMinima(fechaNacimiento: Date | string | null | undefined, minimo = EDAD_MINIMA_ANIOS): boolean {
  if (!fechaNacimiento) return true;
  const nacimiento = aDate(fechaNacimiento);
  const hoy = new Date();
  if (isNaN(nacimiento.getTime()) || nacimiento > hoy) return false;
  return edadEnAnios(nacimiento) >= minimo;
}

export function edadMinimaValidator(minimo = EDAD_MINIMA_ANIOS): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null =>
    cumpleEdadMinima(control.value, minimo) ? null : { edadMinima: true };
}
