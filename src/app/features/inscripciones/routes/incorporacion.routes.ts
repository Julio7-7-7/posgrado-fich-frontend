import { Routes } from '@angular/router';

export const INCORPORACION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/incorporacion-index/incorporacion-index').then(m => m.IncorporacionIndexComponent),
  },
  {
    path: ':idEdicion',
    loadComponent: () =>
      import('../pages/incorporacion-index/incorporacion-index').then(m => m.IncorporacionIndexComponent),
  },
];
