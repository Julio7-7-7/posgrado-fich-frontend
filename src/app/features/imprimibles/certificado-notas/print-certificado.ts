import { ChangeDetectionStrategy, Component, computed, input, ViewEncapsulation } from '@angular/core';
import { CertificadoNotas } from '../../certificados-notas/models/certificado.model';
import { CertificadoNotasInfo } from '../../informes-notas/models/informe-notas.model';
import { nombreCompleto } from '../../../core/utils/nombre-utils';
import { LOGO_UPGC, LOGO_FICH } from '../../../core/utils/imagenes';

/* Documento imprimible del Certificado de Notas.
   Feature-based: vive en features/imprimibles/certificado-notas
   con sus propios estilos (sin @page propio: hereda el landscape global).
   Usado en individual (?id=) y en tanda (?informe=) desde certificado-preview. */
@Component({
  selector: 'app-print-certificado',
  standalone: true,
  imports: [],
  templateUrl: './print-certificado.html',
  styleUrl: './print-certificado.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintCertificadoComponent {
  certificado = input.required<CertificadoNotas | CertificadoNotasInfo>();
  fechaImpresion = input('');
  tanda = input(false);

  nombreCompleto = nombreCompleto;
  readonly logoUpgc = LOGO_UPGC;
  readonly logoFich = LOGO_FICH;

  codigoDisplay(c: CertificadoNotas | CertificadoNotasInfo): string {
    return c.codigo || 'S/N';
  }

  firmante(c: CertificadoNotas | CertificadoNotasInfo): string | null {
    return c.emitido_por_nombre ?? null;
  }

  promedioLabel(p: number | null): string {
    if (p === null) return '—';
    return String(p);
  }

  fmtMesLargo(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
      'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return `${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
  }

  nImp(c: CertificadoNotas | CertificadoNotasInfo): number {
    return 'n_impresiones' in c ? (c as CertificadoNotas).n_impresiones : 0;
  }
}