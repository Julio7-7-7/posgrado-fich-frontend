import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { InscripcionTranscript } from '../../inscripciones/models/inscripcion-edicion.model';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';

export interface ModuloResumenRow {
  numero: number;
  nombre: string;
  nota: number | null;
  calificacionLabel: string;
  estadoLabel: string;
  estadoClase: 'ok' | 'bad' | 'migrada' | 'curso' | 'pend' | 'saltado';
}

/* Documento imprimible del Resumen Académico (el "transcript"). Vive en
   features/imprimibles/ con su propio @page, como el resto — pero a
   propósito NO imita al Certificado de Notas (sin firma, con aviso
   "documento informativo"): es un listado de referencia, no pasa por la
   numeración oficial de certificados ni certifica nada. */
@Component({
  selector: 'app-print-resumen-academico',
  standalone: true,
  imports: [],
  templateUrl: './print-resumen-academico.html',
  styleUrl: './print-resumen-academico.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintResumenAcademicoComponent {
  alumnoNombre = input('');
  alumnoApellido = input('');
  alumnoCi = input<string | null>(null);
  inscripcion = input<InscripcionTranscript | null>(null);
  situacionTexto = input('');
  promedio = input<number | null>(null);
  promedioClasificacion = input('');
  modulos = input<ModuloResumenRow[]>([]);
  fechaImpresion = input('');

  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;

  alumnoNombreCompleto(): string {
    return [this.alumnoApellido(), this.alumnoNombre()].filter(Boolean).join(' ').trim();
  }

  semestreLabel(s: number | null | undefined): string {
    if (!s) return '';
    return s === 1 ? 'I' : 'II';
  }

  estadoLabel(estado: string | undefined): string {
    const map: Record<string, string> = {
      postulante: 'Postulante', observado: 'Observado', inscrito: 'Inscrito',
      incorporado: 'Incorporado', finalizado: 'Finalizado', retirado: 'Retirado', graduado: 'Graduado',
    };
    return map[estado || ''] || (estado ?? '—');
  }

  promedioTexto(): string {
    const p = this.promedio();
    return p === null ? '—' : String(Math.floor(p + 0.5));
  }
}
