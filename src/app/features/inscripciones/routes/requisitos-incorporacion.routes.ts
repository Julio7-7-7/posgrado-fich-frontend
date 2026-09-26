import { Routes } from '@angular/router';
import { RequisitosIncorporacionIndexComponent } from '../pages/requisitos-incorporacion-index/requisitos-incorporacion-index';

export const REQUISITOS_INCORPORACION_ROUTES: Routes = [
  {
    path: '',
    component: RequisitosIncorporacionIndexComponent,
  },
  {
    path: ':id',
    loadComponent: () => import('../pages/requisitos-incorporacion-detalle/requisitos-incorporacion-detalle').then(m => m.RequisitosIncorporacionDetalleComponent),
  },
];
