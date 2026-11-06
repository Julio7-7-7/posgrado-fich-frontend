import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';

export interface DashboardStats {
  total_programas: number;
  total_docentes: number;
  total_tipos: number;
  total_alumnos: number;
  total_inscripciones: number;
  inscripciones_activas: number;
  total_pagos_confirmados: number;
  monto_total_pagos: number;
  cantidad_pagos_hoy: number;
  monto_pagos_hoy: number;
  inscripciones_hoy: number;
  modulos_en_curso: number;
}

export interface CronogramaModulo {
  id_detalle_programa_modulo: number;
  orden: number;
  nombre: string;
  sigla: string;
  modalidad_dictado: string | null;
  estado: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  dias_para_inicio: number | null;
  dias_para_fin: number | null;
}

export interface CronogramaEdicion {
  id_programa_version_edicion: number;
  id_programa: number | null;
  id_programa_version: number;
  programa: string;
  tipo_programa: string;
  version: number;
  edicion: number;
  anio: number;
  semestre: number;
  modalidad: string;
  estado: string;
  fecha_inicio_edicion: string | null;
  fecha_fin_edicion: string | null;
  modulos: CronogramaModulo[];
}

export interface DashboardAtencion {
  solicitudes_pendientes: number;
  documentacion_pendiente: number;
  contrataciones_pendientes: number;
  ordenes_pendientes_cobro: number;
  carpetas_fisicas_vencidas: number;
}

@Injectable({ providedIn: 'root' })
export class DashboardService extends ApiService {
  getStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${this.baseUrl}/dashboard/stats`);
  }

  getCronograma(): Observable<CronogramaEdicion[]> {
    return this.http.get<CronogramaEdicion[]>(`${this.baseUrl}/dashboard/cronograma`);
  }

  getAtencion(): Observable<DashboardAtencion> {
    return this.http.get<DashboardAtencion>(`${this.baseUrl}/dashboard/atencion`);
  }

  getDocumentacionPendienteEdiciones(): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/dashboard/documentacion-pendiente`);
  }
}
