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
    path: 'horario',
    loadComponent: () =>
      import('../pages/cuadro-horario-edicion/cuadro-horario-edicion').then(m => m.CuadroHorarioEdicionComponent),
  },
];
