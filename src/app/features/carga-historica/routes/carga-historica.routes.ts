import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const CARGA_HISTORICA_ROUTES: Routes = [
  {
    path: ':edicionId/carga',
    loadComponent: () =>
      import('../pages/carga-historica-page/carga-historica-page').then(m => m.CargaHistoricaPageComponent),
    canActivate: [permisoGuard('carga_historica')],
  },
];