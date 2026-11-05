import { Component, input, ViewEncapsulation } from '@angular/core';
import { PostulanteResponse } from '../../documentacion/models/documentacion.model';
import { GrupoModalidad } from '../../documentacion/pages/doc-matriz/doc-matriz';
import { nombreCompleto } from '../../../core/utils/nombre-utils';
import { LOGO_UPGC, LOGO_FICH } from '../../../core/utils/imagenes';

@Component({
  selector: 'app-print-matriz-doc',
  standalone: true,
  imports: [],
  templateUrl: './print-matriz-doc.html',
  styleUrl: './print-matriz-doc.css',
  encapsulation: ViewEncapsulation.None,
})
export class PrintMatrizDocComponent {
  grupos = input<GrupoModalidad[]>([]);
  programa = input('');
  programaCodigo = input<string | null>(null);
  version = input<number | string>('');
  edicion = input<number | string>('');
  gestion = input('');
  fecha = input('');
  total = input(0);

  readonly logoUpgc = LOGO_UPGC;
  readonly logoFich = LOGO_FICH;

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
      entregado: '◆',
      aceptado: '✓',
      rechazado: '✗',
      sin_doc: '·',
    };
    return map[estado] || '·';
  }

  // Líneas del header de una columna de requisito: con 2 palabras o menos
  // entran cómodas seguidas en una sola línea ("Fotocopia Carnet"); recién
  // con 3 o más se apilan una por línea ("Media" / "Beca" / "UAGRM") para
  // que la columna no se ensanche de más por un nombre largo.
  lineasDe(nombre: string): string[] {
    const palabras = nombre.trim().split(/\s+/);
    return palabras.length >= 3 ? palabras : [nombre.trim()];
  }
}