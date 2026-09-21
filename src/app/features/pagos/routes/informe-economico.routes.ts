import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const INFORME_ECONOMICO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/informe-economico/informe-economico').then(m => m.InformeEconomicoComponent),
    canActivate: [permisoGuard('pagos.ver')],
  },
];
