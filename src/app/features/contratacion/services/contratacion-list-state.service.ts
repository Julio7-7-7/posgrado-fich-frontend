import { Injectable } from '@angular/core';

export interface ContratacionListState {
  terminoBusqueda: string;
  filtroProgramaId: number | null;
  filtroVersionId: number | null;
  filtroEdicionId: number | null;
  filtroAnio: number | null;
  sortField: 'estado' | 'docente' | 'programa' | 'fecha_inicio';
  sortDirection: 'asc' | 'desc';
  agruparPor: 'ninguno' | 'docente' | 'modulo';
  pageIndex: number;
  pageSize: number;
}

const ESTADO_INICIAL: ContratacionListState = {
  terminoBusqueda: '',
  filtroProgramaId: null,
  filtroVersionId: null,
  filtroEdicionId: null,
  filtroAnio: null,
  sortField: 'estado',
  sortDirection: 'asc',
  agruparPor: 'ninguno',
  pageIndex: 0,
  pageSize: 20,
};

/** Recuerda la búsqueda/filtros de /contrataciones mientras dura la sesión
 * del navegador — sin esto, entrar al detalle de un docente y volver
 * destruye y recrea ContratacionListComponent, perdiendo lo que se había
 * tipeado en el buscador. */
@Injectable({ providedIn: 'root' })
export class ContratacionListStateService {
  private estado: ContratacionListState = { ...ESTADO_INICIAL };

  obtener(): ContratacionListState {
    return this.estado;
  }

  guardar(estado: ContratacionListState): void {
    this.estado = { ...estado };
  }
}
