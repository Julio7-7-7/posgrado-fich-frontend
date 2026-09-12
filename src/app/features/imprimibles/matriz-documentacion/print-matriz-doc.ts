import { Component, input } from '@angular/core';
import { PostulanteResponse } from '../../documentacion/models/documentacion.model';
import { GrupoModalidad } from '../../documentacion/pages/doc-matriz/doc-matriz';
import { nombreCompleto } from '../../../core/utils/nombre-utils';

@Component({
  selector: 'app-print-matriz-doc',
  standalone: true,
  imports: [],
  templateUrl: './print-matriz-doc.html',
  styleUrl: './print-matriz-doc.css',
})
export class PrintMatrizDocComponent {
  grupos = input<GrupoModalidad[]>([]);
  contexto = input('');
  fecha = input('');
  total = input(0);

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      postulante: 'Postulante',
      observado: 'Observado',
      inscrito: 'Inscrito',
      incorporado: 'Incorporado',
      finalizado: 'Finalizado',
      retirado: 'Retirado',
    };
    return map[estado] || estado;
  }

  nombrePostulante(p: PostulanteResponse): string {
    return nombreCompleto(p.alumno);
  }

  getCeldaEstado(p: PostulanteResponse, reqId: number): string {
    const doc = p.control_documentacion.find(d => d.id_requisito === reqId);
    return doc?.estado || 'sin_doc';
  }

  cellSimbolo(estado: string): string {
    const map: Record<string, string> = {
      pendiente: '○',
      entregado: '◫',
      aceptado: '✓',
      rechazado: '✗',
      sin_doc: '·',
    };
    return map[estado] || '·';
  }
}