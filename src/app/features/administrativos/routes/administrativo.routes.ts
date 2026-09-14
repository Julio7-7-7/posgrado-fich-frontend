import { Routes } from '@angular/router';
import { AdministrativoListComponent } from '../pages/administrativo-list/administrativo-list';
import { AdministrativoFormComponent } from '../pages/administrativo-form/administrativo-form';

export const ADMINISTRATIVO_ROUTES: Routes = [
  {
    path: '',
    component: AdministrativoListComponent
  },
  {
    path: 'nuevo',
    component: AdministrativoFormComponent
  },
  {
    path: 'editar/:id',
    component: AdministrativoFormComponent
  },
];