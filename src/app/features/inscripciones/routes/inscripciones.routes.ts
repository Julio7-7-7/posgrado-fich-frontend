import { Routes } from '@angular/router';
import { permisoGuard } from '../../../core/guards/auth.guard';

export const INSCRIPCIONES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../pages/inscripciones-landing/inscripcion-landing').then(m => m.InscripcionesLandingComponent),
  },
  {
    path: ':idEdicion',
    loadComponent: () =>
      import('../pages/inscripciones-edicion/inscripcion-edicion').then(m => m.InscripcionesEdicionComponent),
  },
  {
    path: ':idEdicion/inscribir',
    loadComponent: () =>
      import('../pages/inscribir-alumno/inscribir-alumno').then(m => m.InscribirAlumnoComponent),
    canActivate: [permisoGuard('alumnos.crear')],
  },
];
