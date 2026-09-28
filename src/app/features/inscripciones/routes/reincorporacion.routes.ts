import { Routes } from '@angular/router';

export const REINCORPORACION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import(
        '../pages/candidatos-reincorporacion/candidatos-reincorporacion'
      ).then(m => m.CandidatosReincorporacionComponent),
  },
  {
    path: ':idEdicion',
    loadComponent: () =>
      import(
        '../pages/candidatos-reincorporacion/candidatos-reincorporacion'
      ).then(m => m.CandidatosReincorporacionComponent),
  },
];