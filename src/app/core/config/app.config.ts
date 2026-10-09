import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes'; 
import { provideAnimations } from '@angular/platform-browser/animations';
import { DateAdapter, MAT_DATE_FORMATS, MAT_DATE_LOCALE } from '@angular/material/core';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { DdMmYyyyDateAdapter } from './dd-mm-yyyy-date-adapter';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimations(),
    { provide: MAT_DATE_LOCALE, useValue: 'es-BO' },
    // provideNativeDateAdapter() no sirve acá: su parse() ignora el formato
    // declarado y cae al Date.parse() nativo (asume MM/DD/YYYY) — ver
    // dd-mm-yyyy-date-adapter.ts para el detalle del bug que esto evita.
    { provide: DateAdapter, useClass: DdMmYyyyDateAdapter },
    {
      provide: MAT_DATE_FORMATS,
      useValue: {
        parse: { dateInput: ['DD/MM/YYYY', 'D/M/YYYY'] },
        display: {
          dateInput: 'DD/MM/YYYY',
          monthYearLabel: { year: 'numeric', month: 'short' },
          dateA11yLabel: { year: 'numeric', month: 'long', day: 'numeric' },
          monthYearA11yLabel: { year: 'numeric', month: 'long' },
        },
      },
    },
  ]
};