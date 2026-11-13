import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { DetalleProgramaAlumno, AutoInscribirRequest, ControlDocumentacionAlumno } from '../models/detalle-programa-alumno.model';
import { Solicitud, SolicitudConDetalle, PuedeMigrarResponse, CandidatoMigracion, CandidatoReincorporacion } from '../models/solicitud-incorporacion.model';

@Injectable({ providedIn: 'root' })
export class DetalleProgramaAlumnoService extends ApiService {
  private readonly endpoint = 'detalle-programa-alumno';

  getMisInscripciones(): Observable<DetalleProgramaAlumno[]> {
    return this.http.get<DetalleProgramaAlumno[]>(`${this.baseUrl}/${this.endpoint}/mis-inscripciones`);
  }

  getMiInscripcion(id: number): Observable<DetalleProgramaAlumno> {
    return this.http.get<DetalleProgramaAlumno>(`${this.baseUrl}/${this.endpoint}/mi-inscripcion/${id}`);
  }

  autoInscribir(data: AutoInscribirRequest): Observable<DetalleProgramaAlumno> {
    return this.http.post<DetalleProgramaAlumno>(`${this.baseUrl}/${this.endpoint}/auto-inscribir`, data);
  }

  retirar(id: number, motivo?: string): Observable<DetalleProgramaAlumno> {
    return this.http.patch<DetalleProgramaAlumno>(`${this.baseUrl}/${this.endpoint}/${id}/retirar`, { motivo: motivo ?? null });
  }

  subirDocumento(idControl: number, urlDocumento: string): Observable<ControlDocumentacionAlumno> {
    return this.http.post<ControlDocumentacionAlumno>(
      `${this.baseUrl}/control-documentacion/${idControl}/subir-documento`,
      { url_documento: urlDocumento }
    );
  }

  solicitar(data: {
    id_programa_version_edicion?: number | null;
    id_modalidad_academica?: number | null;
    id_tipo_descuento?: number | null;
    id_carrera?: number | null;
    numero_registro?: string | null;
    modulo_inicio?: number;
    url_documento?: string;
    motivo?: string;
  }): Observable<Solicitud> {
    return this.http.post<Solicitud>(`${this.baseUrl}/solicitud/solicitar`, data);
  }

  subirDocumentoSolicitud(idSolicitud: number, idDoc: number, urlDocumento: string): Observable<Solicitud> {
    return this.http.patch<Solicitud>(
      `${this.baseUrl}/solicitud/${idSolicitud}/documentos/${idDoc}/subir`,
      { url_documento: urlDocumento }
    );
  }

  getMisSolicitudes(): Observable<SolicitudConDetalle[]> {
    return this.http.get<SolicitudConDetalle[]>(`${this.baseUrl}/solicitud/mis-solicitudes`);
  }

  puedeMigrar(idDpa: number): Observable<PuedeMigrarResponse> {
    return this.http.get<PuedeMigrarResponse>(
      `${this.baseUrl}/solicitud/puede-migrar`,
      { params: { id_detalle_programa_alumno: idDpa } }
    );
  }

  inscribirAdmin(data: {
    id_alumno: number;
    id_programa_version_edicion?: number | null;
    id_modalidad_academica?: number | null;
    id_tipo_descuento?: number | null;
    id_carrera?: number | null;
    numero_registro?: string | null;
    id_modulo_inicio?: number | null;
    motivo?: string;
    justificacion_deuda?: string | null;
  }): Observable<SolicitudConDetalle> {
    return this.http.post<SolicitudConDetalle>(`${this.baseUrl}/solicitud/crear-admin`, data);
  }

  getCandidatosMigracion(): Observable<CandidatoMigracion[]> {
    return this.http.get<CandidatoMigracion[]>(`${this.baseUrl}/solicitud/candidatos-migracion`);
  }

  getCandidatosReincorporacion(): Observable<CandidatoReincorporacion[]> {
    return this.http.get<CandidatoReincorporacion[]>(`${this.baseUrl}/solicitud/candidatos-reincorporacion`);
  }
}
