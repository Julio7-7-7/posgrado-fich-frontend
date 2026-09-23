import { Routes } from '@angular/router';
import { DisposicionHorasIndexComponent } from '../pages/disposicion-horas-index/disposicion-horas-index';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const DISPOSICION_HORAS_ROUTES: Routes = [
  {
    path: '',
    component: DisposicionHorasIndexComponent,
  },
  {
    path: ':id',
    loadComponent: () => import('../pages/disposicion-horas-detalle/disposicion-horas-detalle').then(m => m.DisposicionHorasDetalleComponent),
    canActivate: [permisoGuard('disposicion_horas.ver')],
  },
];
