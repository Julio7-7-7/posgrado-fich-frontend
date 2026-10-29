import { Routes } from '@angular/router';
import { RecuperatorioListComponent } from '../pages/recuperatorio-list/recuperatorio-list';

export const RECUPERATORIO_DIRECTOR_ROUTES: Routes = [
  {
    path: '',
    component: RecuperatorioListComponent,
  },
  {
    path: ':idDpm',
    loadComponent: () => import('../pages/recuperatorio-carga/recuperatorio-carga').then(m => m.RecuperatorioCargaComponent),
  },
];
