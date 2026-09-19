import { Routes } from '@angular/router';

export const RUTA_DOCUMENTAL_DOCENTES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('../pages/ruta-documental-index/ruta-documental-index').then(m => m.RutaDocumentalIndexComponent),
  },
  {
    path: ':id',
    loadComponent: () => import('../pages/ruta-documental-detalle/ruta-documental-detalle').then(m => m.RutaDocumentalDetalleComponent),
  },
];
