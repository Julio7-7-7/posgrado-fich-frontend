import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { DetalleProgramaAlumno } from '../../alumno/models/detalle-programa-alumno.model';
import { TransaccionPagoResponse } from '../../pagos/models/pago.model';
import { InscripcionHistoricoRequest, PagoHistoricoRequest } from '../models/carga-historica.model';

@Injectable({ providedIn: 'root' })
export class CargaHistoricaService extends ApiService {

  inscribirHistorico(data: InscripcionHistoricoRequest): Observable<DetalleProgramaAlumno> {
    return this.http.post<DetalleProgramaAlumno>(
      `${this.baseUrl}/detalle-programa-alumno/historico`, data,
    );
  }

  registrarPagoHistorico(idDpa: number, data: PagoHistoricoRequest): Observable<TransaccionPagoResponse> {
    return this.http.post<TransaccionPagoResponse>(
      `${this.baseUrl}/pagos/historico/${idDpa}`, data,
    );
  }
}