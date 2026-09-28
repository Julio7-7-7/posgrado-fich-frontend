import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const REPORTES_POBLACION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/reporte-poblacion/reporte-poblacion').then(m => m.ReportePoblacionComponent),
    canActivate: [permisoGuard('reportes.ver')],
  },
];
