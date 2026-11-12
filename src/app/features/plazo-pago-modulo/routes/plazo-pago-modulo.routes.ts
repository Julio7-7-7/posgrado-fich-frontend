import { Routes } from '@angular/router';
import { PlazoPagoModuloIndexComponent } from '../pages/plazo-pago-modulo-index/plazo-pago-modulo-index';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const PLAZO_PAGO_MODULO_ROUTES: Routes = [
  {
    path: '',
    component: PlazoPagoModuloIndexComponent,
  },
  {
    path: ':id',
    loadComponent: () => import('../pages/plazo-pago-modulo-detalle/plazo-pago-modulo-detalle').then(m => m.PlazoPagoModuloDetalleComponent),
    canActivate: [permisoGuard('plazo_pago_modulo.ver')],
  },
];
