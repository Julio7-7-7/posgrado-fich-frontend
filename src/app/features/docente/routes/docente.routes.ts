import { Routes } from '@angular/router';
import { DocenteListComponent } from '../pages/docente-list/docente-list';
import { DocenteDetalleComponent } from '../pages/docente-detalle/docente-detalle';

export const DOCENTE_ROUTES: Routes = [
  {
    path: '',
    component: DocenteListComponent
  },
  {
    path: ':id',
    component: DocenteDetalleComponent
  },
];
