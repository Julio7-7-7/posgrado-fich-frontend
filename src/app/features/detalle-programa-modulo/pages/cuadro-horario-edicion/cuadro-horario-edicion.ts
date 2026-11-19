import { Component, OnInit, signal, computed, inject, DestroyRef, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { DetalleService } from '../../services/detalle.service';
import { HorarioService } from '../../../horario/services/horario.service';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { DetalleProgramaModulo } from '../../models/detalle.model';
import { ProgramaVersionEdicion, ModalidadType } from '../../../edicion/models/edicion.model';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { LOGO_FICH, LOGO_UPGC } from '../../../../core/utils/imagenes';

interface FilaHorario {
  dia: string;
  diaKey: string;
  hora_ini: string;
  hora_fin: string;
}

interface FilaModulo {
  detalle: DetalleProgramaModulo;
  horarios: FilaHorario[];
}

const ORDEN_DIAS: Record<string, number> = {
  lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, domingo: 7,
};

const DIA_LABEL: Record<string, string> = {
  lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', jueves: 'Jueves',
  viernes: 'Viernes', sabado: 'Sábado', domingo: 'Domingo',
};

const MODALIDAD_LABEL: Record<ModalidadType, string> = {
  presencial: 'Presencial', virtual: 'Virtual', semipresencial: 'Semipresencial',
};

/* Página propia (no .page-container) porque reproduce un documento
   institucional a pantalla completa — el mecanismo global .print-area de
   styles.css oculta igual el navbar/toolbar al imprimir. encapsulation:
   None es obligatorio para que el @page con nombre se aplique (ver
   print-lista.ts) — todo selector queda prefijado con
   app-cuadro-horario-edicion para no filtrarse a otras páginas. */
@Component({
  selector: 'app-cuadro-horario-edicion',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatButtonModule, MatProgressSpinnerModule],
  templateUrl: './cuadro-horario-edicion.html',
  styleUrl: './cuadro-horario-edicion.css',
  encapsulation: ViewEncapsulation.None,
})
export class CuadroHorarioEdicionComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private detalleService = inject(DetalleService);
  private horarioService = inject(HorarioService);
  private edicionService = inject(EdicionService);
  private navBack = inject(NavigationBackService);
  private destroyRef = inject(DestroyRef);

  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;

  idEdicion = signal(0);
  edicion = signal<ProgramaVersionEdicion | null>(null);
  filas = signal<FilaModulo[]>([]);
  loading = signal(true);
  error = signal<string | null>(null);

  totalHoras = computed(() =>
    this.filas().reduce((sum, f) => sum + (f.detalle.modulo.horas_academicas || 0), 0)
  );
  totalCreditos = computed(() =>
    this.filas().reduce((sum, f) => sum + (f.detalle.modulo.creditos || 0), 0)
  );

  ngOnInit(): void {
    const match = this.router.url.match(/\/ediciones\/(\d+)\/modulos/);
    if (!match) {
      this.error.set('Edición no especificada');
      this.loading.set(false);
      return;
    }
    this.idEdicion.set(+match[1]);
    this.cargar();
  }

  private cargar(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      edicion: this.edicionService.getById(this.idEdicion()),
      detalles: this.detalleService.getAll(this.idEdicion()),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ edicion, detalles }) => {
        this.edicion.set(edicion);
        const ordenados = [...detalles].sort((a, b) => a.orden - b.orden);

        if (ordenados.length === 0) {
          this.filas.set([]);
          this.loading.set(false);
          return;
        }

        forkJoin(ordenados.map(d => this.horarioService.getAll(d.id_detalle_programa_modulo)))
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: (listas) => {
              this.filas.set(ordenados.map((detalle, i) => ({
                detalle,
                horarios: listas[i]
                  .filter(h => h.estado === 'activo')
                  .sort((a, b) => (ORDEN_DIAS[a.dia] ?? 99) - (ORDEN_DIAS[b.dia] ?? 99))
                  .map(h => ({ dia: DIA_LABEL[h.dia] || h.dia, diaKey: h.dia, hora_ini: h.hora_ini, hora_fin: h.hora_fin })),
              })));
              this.loading.set(false);
            },
            error: () => {
              this.error.set('No se pudieron cargar los horarios de los módulos.');
              this.loading.set(false);
            },
          });
      },
      error: () => {
        this.error.set('No se pudo cargar la información de la edición.');
        this.loading.set(false);
      },
    });
  }

  modalidadLabel(m: ModalidadType | null | undefined): string {
    return m ? MODALIDAD_LABEL[m] : '—';
  }

  fmtFecha(iso: string | null): string {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  fmtHora(hora: string): string {
    return hora?.slice(0, 5) || '';
  }

  fechaImpresion(): string {
    return new Date().toLocaleDateString('es-BO');
  }

  fmtMonto(monto: number | null | undefined): string {
    return 'Bs ' + (monto ?? 0).toLocaleString('es-BO');
  }

  volver(): void {
    const base = this.router.url.replace(/\/modulos\/horario.*/, '/modulos');
    this.navBack.retornar([base]);
  }

  imprimir(): void {
    window.print();
  }
}
