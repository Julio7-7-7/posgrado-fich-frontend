import { Routes } from '@angular/router';
import { PlazoCalificacionIndexComponent } from '../pages/plazo-calificacion-index/plazo-calificacion-index';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const PLAZO_CALIFICACION_ROUTES: Routes = [
  {
    path: '',
    component: PlazoCalificacionIndexComponent,
  },
  {
    path: ':id',
    loadComponent: () => import('../pages/plazo-calificacion-detalle/plazo-calificacion-detalle').then(m => m.PlazoCalificacionDetalleComponent),
    canActivate: [permisoGuard('plazo_calificacion.ver')],
  },
];
