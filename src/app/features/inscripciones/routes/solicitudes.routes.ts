import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const SOLICITUDES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/solicitudes-incorporacion/solicitudes-incorporacion').then(m => m.SolicitudesIncorporacionComponent),
  },
  {
    path: 'incorporaciones',
    loadComponent: () =>
      import('../pages/incorporacion-index/incorporacion-index').then(m => m.IncorporacionIndexComponent),
    canActivate: [permisoGuard('alumnos.editar')],
  },
  {
    path: 'migraciones',
    loadComponent: () =>
      import('../pages/candidatos-migracion/candidatos-migracion').then(m => m.CandidatosMigracionComponent),
    canActivate: [permisoGuard('alumnos.editar')],
  },
  {
    path: 'reincorporaciones',
    loadComponent: () =>
      import('../pages/candidatos-reincorporacion/candidatos-reincorporacion').then(m => m.CandidatosReincorporacionComponent),
    canActivate: [permisoGuard('alumnos.editar')],
  },
];
