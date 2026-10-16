import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Chart, registerables } from 'chart.js';
import { AuthService } from '../../../../core/services/auth.service';
import {
  OpcionesReportes,
  ReporteFiltros,
  ReportePoblacion,
  aParams,
  filtrosIniciales,
} from '../../../reportes/models/reporte.model';
import { ReporteOpcionesService } from '../../../reportes/services/reporte-opciones.service';
import { ReporteFiltrosComponent } from '../../../reportes/shared/reporte-filtros/reporte-filtros';
import {
  ESTADO_POB_COLORS,
  descripcionFiltros,
  fmtEntero,
  fmtFecha,
} from '../../../reportes/utils/reporte-formato';
import {
  encabezadoReporte,
  imprimirReporte,
  tablaImpresion,
} from '../../../reportes/utils/reporte-print';
import { ReportePoblacionService } from '../../services/reporte-poblacion.service';

Chart.register(...registerables);

@Component({
  selector: 'app-reporte-poblacion',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatTooltipModule,
    ReporteFiltrosComponent,
  ],
  templateUrl: './reporte-poblacion.html',
  styleUrl: './reporte-poblacion.css',
})
export class ReportePoblacionComponent implements OnInit {
  private readonly api = inject(ReportePoblacionService);
  private readonly opcionesApi = inject(ReporteOpcionesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);

  protected readonly opciones = signal<OpcionesReportes | null>(null);
  protected readonly filtros = signal<ReporteFiltros>(filtrosIniciales());
  protected readonly datos = signal<ReportePoblacion | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly fmtEntero = fmtEntero;

  protected readonly columnasEstado = ['estado', 'cantidad', 'porcentaje'];
  protected readonly columnasPrograma = ['programa', 'cantidad', 'retirados', 'graduados'];

  protected readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly canvasEvolucion = viewChild<ElementRef<HTMLCanvasElement>>('canvasEvolucion');

  protected readonly puedeGenerar = computed(() => this.auth.hasPermiso('reportes.generar'));
  protected readonly puedeImprimir = computed(() => this.puedeGenerar() && !!this.datos());

  protected readonly subtitulo = computed(() => {
    const d = this.datos();
    if (!d) return '';
    const rango = `${fmtFecha(d.desde)} al ${fmtFecha(d.hasta)}`;
    const desc = descripcionFiltros(this.filtros(), this.opciones());
    return desc ? `${rango} · ${desc}` : rango;
  });

  protected readonly porEstado = computed(() => {
    const d = this.datos();
    if (!d || d.total === 0) return [];
    return d.por_estado.map(e => ({
      ...e,
      porcentaje: Math.round((e.cantidad / d.total) * 100),
    }));
  });

  constructor() {
    afterRenderEffect(() => {
      const canvas = this.canvas()?.nativeElement;
      const filas = this.porEstado().filter(e => e.cantidad > 0);
      if (!canvas || !filas.length) return;
      this.renderEstados(canvas, filas);
    });

    afterRenderEffect(() => {
      const canvas = this.canvasEvolucion()?.nativeElement;
      const d = this.datos();
      if (!canvas || !d || !d.evolucion.length) return;
      this.renderEvolucion(canvas, d);
    });
  }

  ngOnInit(): void {
    this.opcionesApi
      .opciones()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: o => this.opciones.set(o),
        error: () => this.error.set('No se pudieron cargar los programas y carreras del reporte.'),
      });
    this.cargar();
  }

  protected onFiltrosCambio(): void {
    this.cargar();
  }

  protected imprimir(): void {
    const d = this.datos();
    if (!d) return;
    const desc = descripcionFiltros(this.filtros(), this.opciones());
    const periodo = `Del ${fmtFecha(d.desde)} al ${fmtFecha(d.hasta)}${desc ? ' · ' + desc : ''}`;
    const html =
      encabezadoReporte('Reporte de Población Estudiantil', periodo, 'portrait') +
      `<div class="kpis">
        <div class="kpi"><b>${fmtEntero(d.total)}</b><span>Inscripciones</span></div>
        <div class="kpi"><b>${fmtEntero(d.incorporaciones)}</b><span>Incorporaciones</span></div>
        <div class="kpi"><b>${fmtEntero(d.egresados.total)}</b><span>Egresados</span></div>
      </div>
      <h2>Distribución por estado</h2>` +
      tablaImpresion(
        ['Estado', 'Cantidad', '%'],
        d.por_estado.map(e => [e.label, e.cantidad, d.total ? Math.round((e.cantidad / d.total) * 100) : 0]),
        [1, 2],
      ) +
      `<h2>Por programa</h2>` +
      tablaImpresion(
        ['Programa', 'Inscritos', 'Retirados', 'Graduados'],
        d.por_programa.map(p => [p.programa, p.cantidad ?? 0, p.retirados ?? 0, p.graduados ?? 0]),
        [1, 2, 3],
      ) +
      `<h2>Incorporaciones y egresados</h2>` +
      tablaImpresion(
        ['Indicador', 'Cantidad'],
        [
          ['Incorporaciones', d.incorporaciones],
          ['Egresados Educación Continua', d.egresados.educacion_continua],
          ['Egresados Profesionales', d.egresados.profesionales],
        ],
        [1],
      );
    imprimirReporte('Reporte de Población Estudiantil', html);
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.api
      .obtener(aParams(this.filtros()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => {
          this.datos.set(r);
          this.cargando.set(false);
        },
        error: e => {
          this.datos.set(null);
          this.cargando.set(false);
          this.error.set(e.error?.detail || 'No se pudo generar el reporte de población.');
        },
      });
  }

  private chartEstados?: Chart;
  private chartEvolucion?: Chart;

  private renderEstados(
    canvas: HTMLCanvasElement,
    filas: { estado: string; label: string; cantidad: number }[],
  ): void {
    this.chartEstados?.destroy();
    this.chartEstados = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: filas.map(e => e.label),
        datasets: [
          {
            data: filas.map(e => e.cantidad),
            backgroundColor: filas.map(e => ESTADO_POB_COLORS[e.estado] ?? '#94a3b8'),
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => `${ctx.label}: ${fmtEntero(Number(ctx.raw))}` } },
        },
      },
    });
  }

  private renderEvolucion(canvas: HTMLCanvasElement, d: ReportePoblacion): void {
    this.chartEvolucion?.destroy();
    this.chartEvolucion = new Chart(canvas, {
      type: 'line',
      data: {
        labels: d.evolucion.map(p => p.periodo),
        datasets: [
          {
            label: 'Inscripciones',
            data: d.evolucion.map(p => p.cantidad ?? 0),
            borderColor: '#1e3a8a',
            backgroundColor: 'rgba(30, 58, 138, 0.12)',
            fill: true,
            tension: 0.3,
            pointRadius: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, grid: { color: 'rgba(15, 23, 42, 0.06)' } },
        },
      },
    });
  }
}
