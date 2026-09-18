import { Routes } from '@angular/router';
import { RedirectExplorerComponent } from '../../../shared/components/redirect-explorer/redirect-explorer';
import { CARGA_HISTORICA_ROUTES } from '../../carga-historica/routes/carga-historica.routes';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const EDICION_ROUTES: Routes = [
  {
    path: '',
    component: RedirectExplorerComponent,
  },
  {
    path: 'nuevo',
    loadComponent: () =>
      import('../pages/edicion-form/edicion-form').then(m => m.EdicionFormComponent),
    canActivate: [permisoGuard('ediciones.crear')],
  },
  {
    path: 'editar/:edicionId',
    loadComponent: () =>
      import('../pages/edicion-form/edicion-form').then(m => m.EdicionFormComponent),
    canActivate: [permisoGuard('ediciones.editar')],
  },
  {
    path: ':edicionId/modulos',
    loadChildren: () =>
      import('../../detalle-programa-modulo/routes/detalle.routes').then(m => m.DETALLE_ROUTES),
  },
  {
    path: ':edicionId/historial',
    loadComponent: () =>
      import('../../detalle-programa-modulo/pages/historial-edicion-page/historial-edicion-page').then(m => m.HistorialEdicionPageComponent),
  },
  {
    path: ':edicionId/postulantes',
    loadComponent: () =>
      import('../pages/edicion-postulantes/edicion-postulantes').then(m => m.EdicionPostulantesComponent),
  },
  ...CARGA_HISTORICA_ROUTES,
];
