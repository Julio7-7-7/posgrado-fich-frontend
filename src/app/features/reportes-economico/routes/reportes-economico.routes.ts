import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const REPORTES_ECONOMICO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/reporte-economico/reporte-economico').then(m => m.ReporteEconomicoComponent),
    canActivate: [permisoGuard('reportes.ver')],
  },
];
