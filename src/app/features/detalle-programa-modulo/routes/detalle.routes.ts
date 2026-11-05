import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const DETALLE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/detalle-list/detalle-list').then(m => m.DetalleListComponent),
  },
  {
    path: 'gestionar/:detalleId',
    loadComponent: () =>
      import('../pages/detalle-gestionar/detalle-gestionar').then(m => m.DetalleGestionarComponent),
    canActivate: [permisoGuard('programacion_modulo.editar')],
  },
  {
    path: 'editar/:detalleId',
    loadComponent: () =>
      import('../pages/detalle-form/detalle-form').then(m => m.DetalleFormComponent),
    canActivate: [permisoGuard('programacion_modulo.editar')],
  },
  {
    path: 'historial/:detalleId',
    loadComponent: () =>
      import('../pages/historial-page/historial-page').then(m => m.HistorialPageComponent),
  },
  {
    path: 'lista-programacion/:detalleId',
    loadComponent: () =>
      import('../pages/lista-modulo-page/lista-modulo-page').then(m => m.ListaModuloPageComponent),
    canActivate: [permisoGuard('programacion_modulo.ver')],
  },
  {
    path: 'lista-programacion/:detalleId/preview',
    loadComponent: () =>
      import('../pages/lista-modulo-preview/lista-modulo-preview').then(m => m.ListaModuloPreviewComponent),
    canActivate: [permisoGuard('programacion_modulo.ver')],
  },
  {
    path: 'horario',
    loadComponent: () =>
      import('../pages/cuadro-horario-edicion/cuadro-horario-edicion').then(m => m.CuadroHorarioEdicionComponent),
  },
];
