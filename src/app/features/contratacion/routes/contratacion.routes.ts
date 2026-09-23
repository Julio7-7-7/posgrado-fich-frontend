import { Routes } from '@angular/router';
import { ContratacionListComponent } from '../pages/contratacion-list/contratacion-list';
import { ContratacionDetalleComponent } from '../pages/contratacion-detalle/contratacion-detalle';

export const CONTRATACION_ROUTES: Routes = [
  {
    path: '',
    component: ContratacionListComponent,
  },
  {
    path: ':id',
    component: ContratacionDetalleComponent,
  },
];
