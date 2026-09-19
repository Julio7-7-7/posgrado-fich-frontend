import { Routes } from '@angular/router';
import { TipoProgramaListComponent } from '../pages/tipo-programa-list/tipo-programa-list';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const TIPO_PROGRAMA_ROUTES: Routes = [
  {
    path: '',
    component: TipoProgramaListComponent,
  },
  {
    path: ':id/ruta-documental',
    loadComponent: () => import('../pages/ruta-documental/ruta-documental').then(m => m.RutaDocumentalComponent),
    canActivate: [permisoGuard('contrataciones.editar')],
  },
  {
    path: ':id/disposicion-horas',
    loadComponent: () => import('../pages/disposicion-horas/disposicion-horas').then(m => m.DisposicionHorasComponent),
    canActivate: [permisoGuard('disposicion_horas.ver')],
  },
];
