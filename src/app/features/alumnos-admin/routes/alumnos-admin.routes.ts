import { Routes } from '@angular/router';
import { AlumnosAdminListComponent } from '../pages/alumnos-admin-list/alumnos-admin-list';
import { AlumnoAdminFormComponent } from '../pages/alumno-admin-form/alumno-admin-form';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const ALUMNOS_ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AlumnosAdminListComponent,
  },
  {
    path: 'nuevo',
    component: AlumnoAdminFormComponent,
    canActivate: [permisoGuard('alumnos.crear')],
  },
  {
    path: 'editar/:id',
    component: AlumnoAdminFormComponent,
    canActivate: [permisoGuard('alumnos.editar')],
  },
];
