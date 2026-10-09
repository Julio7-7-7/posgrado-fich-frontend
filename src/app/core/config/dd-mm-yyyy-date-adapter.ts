import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

/**
 * provideNativeDateAdapter({ parse: { dateInput: ['DD/MM/YYYY', ...] } }) no
 * hace lo que promete: NativeDateAdapter.parse() de Angular Material ignora
 * el formato declarado y cae al Date.parse() nativo del navegador, que para
 * strings "dd/mm/yyyy" asume MM/DD/YYYY (US) — con cualquier día ≤12 el mes
 * y el día terminan invertidos EN SILENCIO (bug real: tipear "05/11/2027"
 * — 5 de noviembre — guardaba 2027-05-11, 11 de mayo). Esto parsea
 * DD/MM/YYYY de verdad, a mano, sin pasar por Date.parse.
 */
@Injectable()
export class DdMmYyyyDateAdapter extends NativeDateAdapter {
  override parse(value: unknown): Date | null {
    if (typeof value !== 'string' || !value.trim()) {
      return value instanceof Date ? value : null;
    }

    const match = value.trim().match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/);
    if (!match) return null;

    const day = Number(match[1]);
    const month = Number(match[2]) - 1;
    const year = Number(match[3]);
    const date = new Date(year, month, day);

    // new Date(2027, 1, 30) no tira error, "rueda" al 2 de marzo — esto
    // rechaza esos desbordes en vez de aceptar una fecha que nadie tipeó.
    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
      return null;
    }
    return date;
  }
}
