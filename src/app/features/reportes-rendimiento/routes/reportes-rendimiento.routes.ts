import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const REPORTES_RENDIMIENTO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/reporte-rendimiento/reporte-rendimiento').then(m => m.ReporteRendimientoComponent),
    canActivate: [permisoGuard('reportes.ver')],
  },
];
