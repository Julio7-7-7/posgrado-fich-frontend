import { Routes } from '@angular/router';
import { EscalaCalificacionIndexComponent } from '../pages/escala-calificacion-index/escala-calificacion-index';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const ESCALA_CALIFICACION_ROUTES: Routes = [
  {
    path: '',
    component: EscalaCalificacionIndexComponent,
  },
  {
    path: ':id',
    loadComponent: () => import('../pages/escala-calificacion-detalle/escala-calificacion-detalle').then(m => m.EscalaCalificacionDetalleComponent),
    canActivate: [permisoGuard('escala_calificacion.ver')],
  },
];
