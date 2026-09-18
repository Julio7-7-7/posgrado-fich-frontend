import { Routes } from '@angular/router';
import { DocenteListComponent } from '../pages/docente-list/docente-list';
import { DocenteFormComponent } from '../pages/docente-form/docente-form';
import { DocenteDetalleComponent } from '../pages/docente-detalle/docente-detalle';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const DOCENTE_ROUTES: Routes = [
  {
    path: '',
    component: DocenteListComponent
  },
  {
    path: 'nuevo',
    component: DocenteFormComponent,
    canActivate: [permisoGuard('docentes.crear')],
  },
  {
    path: 'editar/:id',
    component: DocenteFormComponent,
    canActivate: [permisoGuard('docentes.editar')],
  },
  {
    path: ':id',
    component: DocenteDetalleComponent
  },
];
