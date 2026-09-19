import { Routes } from '@angular/router';
import { ContratacionListComponent } from '../pages/contratacion-list/contratacion-list';
import { ContratacionCreateComponent } from '../pages/contratacion-create/contratacion-create';
import { ContratacionDetalleComponent } from '../pages/contratacion-detalle/contratacion-detalle';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const CONTRATACION_ROUTES: Routes = [
  {
    path: '',
    component: ContratacionListComponent,
  },
  {
    path: 'nuevo',
    component: ContratacionCreateComponent,
    canActivate: [permisoGuard('contrataciones.crear')],
  },
  {
    path: ':id',
    component: ContratacionDetalleComponent,
  },
];
