import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const COMPROMISOS_PAGO_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/compromisos-list/compromisos-list').then(m => m.CompromisosListComponent),
    canActivate: [permisoGuard('compromisos_pago.gestionar')],
  },
  {
    path: 'plantillas',
    loadComponent: () =>
      import('../pages/plantillas-list/plantillas-list').then(m => m.PlantillasListComponent),
    canActivate: [permisoGuard('compromisos_pago.gestionar')],
  },
  {
    path: 'plantillas/:id',
    loadComponent: () =>
      import('../pages/plantilla-form/plantilla-form').then(m => m.PlantillaFormComponent),
    canActivate: [permisoGuard('compromisos_pago.gestionar')],
  },
  {
    path: 'generar/:idDetalle',
    loadComponent: () =>
      import('../pages/compromiso-editor/compromiso-editor').then(m => m.CompromisoEditorComponent),
    canActivate: [permisoGuard('compromisos_pago.gestionar')],
  },
  {
    path: ':id',
    loadComponent: () =>
      import('../pages/compromiso-editor/compromiso-editor').then(m => m.CompromisoEditorComponent),
    canActivate: [permisoGuard('compromisos_pago.gestionar')],
  },
];
