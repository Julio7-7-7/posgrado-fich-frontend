import { ChangeDetectionStrategy, Component, computed, input, ViewEncapsulation } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ContratacionDocente } from '../../contratacion/models/contratacion.model';
import { nombreCompleto } from '../../../core/utils/nombre-utils';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';

export type AgrupacionReporteDocentes = 'ninguno' | 'docente' | 'modulo';

interface GrupoReporte {
  titulo: string;
  items: ContratacionDocente[];
  subtotal: number;
}

/* Documento imprimible del Reporte de Contrataciones Docentes.
   Feature-based: vive en features/imprimibles con su propia regla
   @page (Letter landscape). encapsulation: None es OBLIGATORIO para que
   el @page de print-reporte-docentes.css se aplique sin el scoping de Angular. */
@Component({
  selector: 'app-print-reporte-docentes',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './print-reporte-docentes.html',
  styleUrl: './print-reporte-docentes.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintReporteDocentesComponent {
  items = input<ContratacionDocente[]>([]);
  filtroPrograma = input('Todos');
  filtroVersion = input('Todas');
  filtroEdicion = input('Todas');
  filtroAnio = input('Todos');
  agruparPor = input<AgrupacionReporteDocentes>('ninguno');
  fecha = input('');

  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;
  nombreCompleto = nombreCompleto;

  grupos = computed<GrupoReporte[]>(() => {
    const modo = this.agruparPor();
    const lista = this.items();
    if (modo === 'ninguno') {
      return [{ titulo: '', items: lista, subtotal: this.sumarMonto(lista) }];
    }
    const map = new Map<string, ContratacionDocente[]>();
    for (const c of lista) {
      const key = modo === 'docente'
        ? nombreCompleto(c.docente)
        : `${c.modulo_sigla || '—'} — ${c.modulo_nombre || 'Sin módulo'}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(c);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([titulo, items]) => ({ titulo, items, subtotal: this.sumarMonto(items) }));
  });

  private sumarMonto(items: ContratacionDocente[]): number {
    return items.reduce((sum, c) => sum + (c.monto || 0), 0);
  }

  versionLabel(c: ContratacionDocente): string {
    return c.version ? `V${c.version}` : '—';
  }

  edicionLabel(c: ContratacionDocente): string {
    return c.edicion ? `E${c.edicion}` : '—';
  }

  gestionLabel(c: ContratacionDocente): string {
    return c.anio ? `${c.semestre}-${c.anio}` : '—';
  }

  estadoLabel(c: ContratacionDocente): string {
    if (c.estado === 'formalizado') return 'Formalizado';
    if (c.estado === 'truncado') return 'Truncado';
    return 'Pendiente';
  }

  montoLabel(c: ContratacionDocente): string {
    return c.monto != null ? `Bs ${c.monto.toLocaleString('es-BO')}` : '—';
  }

  montoTexto(monto: number): string {
    return `Bs ${monto.toLocaleString('es-BO')}`;
  }

  get totalMonto(): string {
    return this.sumarMonto(this.items()).toLocaleString('es-BO');
  }
}
