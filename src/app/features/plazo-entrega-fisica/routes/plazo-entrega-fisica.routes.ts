import { Routes } from '@angular/router';
import { PlazoEntregaFisicaIndexComponent } from '../pages/plazo-entrega-fisica-index/plazo-entrega-fisica-index';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const PLAZO_ENTREGA_FISICA_ROUTES: Routes = [
  {
    path: '',
    component: PlazoEntregaFisicaIndexComponent,
  },
  {
    path: ':id',
    loadComponent: () => import('../pages/plazo-entrega-fisica-detalle/plazo-entrega-fisica-detalle').then(m => m.PlazoEntregaFisicaDetalleComponent),
    canActivate: [permisoGuard('plazo_entrega_fisica.ver')],
  },
];
