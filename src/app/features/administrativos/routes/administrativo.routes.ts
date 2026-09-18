import { Routes } from '@angular/router';
import { AdministrativoListComponent } from '../pages/administrativo-list/administrativo-list';
import { AdministrativoFormComponent } from '../pages/administrativo-form/administrativo-form';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const ADMINISTRATIVO_ROUTES: Routes = [
  {
    path: '',
    component: AdministrativoListComponent
  },
  {
    path: 'nuevo',
    component: AdministrativoFormComponent,
    canActivate: [permisoGuard('administrativos.crear')],
  },
  {
    path: 'editar/:id',
    component: AdministrativoFormComponent,
    canActivate: [permisoGuard('administrativos.editar')],
  },
];