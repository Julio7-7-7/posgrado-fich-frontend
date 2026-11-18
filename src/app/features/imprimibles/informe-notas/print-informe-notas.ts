import { ChangeDetectionStrategy, Component, computed, inject, input, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import {
  CertificadoNotasInfo, InformeCarrera, InformeContenido, InformeMatrizFila, InformeModalidad, InformeNotas,
} from '../../informes-notas/models/informe-notas.model';
import { LOGO_UPGC, LOGO_FICH } from '../../../core/utils/imagenes';

@Component({
  selector: 'app-print-informe-notas',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule],
  templateUrl: './print-informe-notas.html',
  styleUrl: './print-informe-notas.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintInformeNotasComponent {
  private router = inject(Router);

  readonly logoUpgc = LOGO_UPGC;
  readonly logoFich = LOGO_FICH;

  informe = input<InformeNotas | null>(null);
  certificados = input<CertificadoNotasInfo[]>([]);
  soloPagados = input(false);
  alumnoFiltro = input<number | null>(null);

  esBorrador = computed(() => {
    const d = this.informe();
    if (!d) return false;
    return (d.contenido?.tipo || d.tipo) === 'borrador';
  });

  contenido = computed<InformeContenido | null>(() => this.informe()?.contenido ?? null);

  numeroTanda = computed(() => this.informe()?.numero_tanda ?? 0);

  tituloEmision = computed(() => {
    const d = this.informe();
    if (!d) return '';
    const ts = d.generado_at || null;
    return ts ? this.fmtTs(ts) : `Em. ${this.fmtDia(d.fecha_emision)}`;
  });

  emitidoPor = computed(() => this.informe()?.emitido_por_nombre ?? null);

  totalCertificados = computed(() => this.informe()?.certificados_count ?? this.certificados().length);

  /** Si el snapshot tiene el campo `cumple` (informes nuevos). En snapshots viejos no existe → no filtrar. */
  private cumpleDisponible = computed(() => {
    const c = this.contenido();
    if (!c) return true;
    const carreras = [
      ...(c.carreras ?? []),
      ...((c.modalidades ?? []).flatMap(m => m.carreras ?? [])),
    ];
    return carreras.some(ca => ca.matriz_filas.some(f => f.cumple !== undefined));
  });

  /** Modalidades (EC → carreras, otras → una sección). Fallback para snapshots viejos. */
  modalidades = computed<InformeModalidad[]>(() => {
    const c = this.contenido();
    if (!c) return [];
    if (c.modalidades && c.modalidades.length) return c.modalidades;
    return this.modalidadesDesdeCarreras(c.carreras);
  });

  fmtDia(iso: string): string {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }

  fmtTs(iso: string | null): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${this.fmtDia(d.toISOString().slice(0, 10))} ${h}:${min}`;
  }

  estadoClass(estado: string): string {
    const ok = ['Completo', 'completo'];
    if (ok.includes(estado)) return 'est-completo';
    if (estado === 'Notas pendientes') return 'est-pendiente';
    if (estado === 'Notas reprobadas') return 'est-reprobado';
    if (estado === 'Pagos incompletos') return 'est-pagos';
    if (estado === 'Con certificado previo') return 'est-previo';
    if (estado === 'Retirado') return 'est-retirado';
    return 'est-otro';
  }

  estadoNotasClass(estado: string): string {
    if (estado === 'Aprobadas') return 'est-completo';
    if (estado === 'Reprobadas') return 'est-reprobado';
    if (estado === 'Retirado') return 'est-retirado';
    return 'est-pendiente';
  }

  estadoTooltip(fila: InformeMatrizFila): string {
    if (fila.estado === 'Completo') {
      return 'Completo: todas las notas aprobadas y pagos al día. Elegible para certificado.';
    }
    if (fila.estado === 'Con certificado previo') {
      return 'Ya cuenta con certificado emitido para esta edición.';
    }
    return fila.estado;
  }

  identificadorDe(fila: InformeMatrizFila): string {
    if (fila.es_educacion_continua) {
      return fila.numero_registro || fila.ci || '—';
    }
    return fila.ci || '—';
  }

  columnaIdent(carrera: InformeCarrera): string {
    const esEc = carrera.matriz_filas.some(f => f.es_educacion_continua);
    return esEc ? 'N.° Registro' : 'C.I.';
  }

  /** Fallback para snapshots viejos: agrupa las carreras planas en secciones por modalidad. */
  private modalidadesDesdeCarreras(carreras: InformeCarrera[]): InformeModalidad[] {
    const grupos: Record<string, InformeCarrera[]> = {};
    for (const c of carreras) {
      const esEc = c.matriz_filas.some(f => f.es_educacion_continua);
      const key = esEc ? 'educación continua' : 'otras';
      (grupos[key] = grupos[key] || []).push(c);
    }
    return Object.values(grupos).map((cs, i) => ({
      nombre: i ? 'Otras modalidades' : 'Educación Continua',
      es_educacion_continua: i === 0,
      carreras: cs,
    }));
  }

  /** Filas que se muestran en una carrera (en final, solo cumplidores; retirados solo en borrador). */
  filasDeCarrera(carrera: InformeCarrera): InformeMatrizFila[] {
    let filas = carrera.matriz_filas;
    if (this.cumpleDisponible() && !this.esBorrador()) {
      filas = filas.filter(f => f.cumple || f.elegible);
    }
    // Filtros de borrador (compartir con estudiantes): solo pagados y/o un alumno puntual.
    if (this.esBorrador()) {
      if (this.soloPagados()) {
        filas = filas.filter(f => f.estado_pagos === 'Completo');
      }
      const idAlumno = this.alumnoFiltro();
      if (idAlumno != null) {
        filas = filas.filter(f => f.id_detalle_programa_alumno === idAlumno);
      }
    }
    return filas;
  }

  tieneFilas(carrera: InformeCarrera): boolean {
    return this.filasDeCarrera(carrera).length > 0;
  }

  contarSector(carreras: InformeCarrera[]): number {
    return carreras.reduce((acc, c) => acc + this.filasDeCarrera(c).length, 0);
  }

  verCertificado(cert: CertificadoNotasInfo): void {
    this.router.navigate(['/certificados-notas/preview'], {
      queryParams: { id: cert.id_certificado },
    });
  }

  abrirCertificado(cert: CertificadoNotasInfo): void {
    const url = this.router.serializeUrl(
      this.router.createUrlTree(['/certificados-notas/preview'], { queryParams: { id: cert.id_certificado } }),
    );
    window.open(url, '_blank');
  }

  imprimirTanda(): void {
    const d = this.informe();
    if (!d) return;
    this.router.navigate(['/certificados-notas/preview'], {
      queryParams: { informe: d.id_informe },
    });
  }
}