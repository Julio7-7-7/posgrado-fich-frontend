import { Routes } from '@angular/router';

export const MIGRACION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import(
        '../pages/candidatos-migracion/candidatos-migracion'
      ).then(m => m.CandidatosMigracionComponent),
  },
  {
    path: ':idEdicion',
    loadComponent: () =>
      import(
        '../pages/candidatos-migracion/candidatos-migracion'
      ).then(m => m.CandidatosMigracionComponent),
  },
];