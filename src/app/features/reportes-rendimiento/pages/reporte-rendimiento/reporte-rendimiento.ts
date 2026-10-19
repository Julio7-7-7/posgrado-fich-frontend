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
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Chart, registerables } from 'chart.js';
import { AuthService } from '../../../../core/services/auth.service';
import {
  ModuloRendimiento,
  OpcionesReportes,
  ReporteFiltros,
  ReporteRendimiento,
  aParams,
  filtrosIniciales,
} from '../../../reportes/models/reporte.model';
import { ReporteOpcionesService } from '../../../reportes/services/reporte-opciones.service';
import { ReporteFiltrosComponent } from '../../../reportes/shared/reporte-filtros/reporte-filtros';
import {
  colorClasif,
  descripcionFiltros,
  fmtDecimal,
  fmtEntero,
  fmtFecha,
  nombreClasif,
} from '../../../reportes/utils/reporte-formato';
import {
  encabezadoReporte,
  imprimirReporte,
  tablaImpresion,
} from '../../../reportes/utils/reporte-print';
import { ReporteRendimientoService } from '../../services/reporte-rendimiento.service';

Chart.register(...registerables);

@Component({
  selector: 'app-reporte-rendimiento',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatTableModule,
    ReporteFiltrosComponent,
  ],
  templateUrl: './reporte-rendimiento.html',
  styleUrl: './reporte-rendimiento.css',
})
export class ReporteRendimientoComponent implements OnInit {
  private readonly api = inject(ReporteRendimientoService);
  private readonly opcionesApi = inject(ReporteOpcionesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);

  protected readonly opciones = signal<OpcionesReportes | null>(null);
  protected readonly filtros = signal<ReporteFiltros>(filtrosIniciales());
  protected readonly datos = signal<ReporteRendimiento | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly columnasClasif = ['clasificacion', 'cantidad', 'porcentaje'];
  protected readonly columnasModulo = ['orden', 'nombre', 'promedio', 'cantidad', 'aprobados', 'reprobados'];

  protected readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly fmtDecimal = fmtDecimal;
  protected readonly fmtEntero = fmtEntero;
  protected readonly nombreClasif = nombreClasif;
  protected readonly colorClasif = colorClasif;

  /** La escala de la barra va de 0 a 100, así que el promedio se lleva a porcentaje. */
  protected promedioPct(m: ModuloRendimiento): number {
    return Math.max(0, Math.min(100, m.promedio));
  }

  protected colorPromedio(promedio: number): string {
    if (promedio >= 70) return '#047857';
    if (promedio > 65) return '#b45309';
    return '#b91c1c';
  }

  protected readonly puedeGenerar = computed(() => this.auth.hasPermiso('reportes.generar'));
  protected readonly puedeImprimir = computed(() => this.puedeGenerar() && !!this.datos());

  protected readonly subtitulo = computed(() => {
    const d = this.datos();
    if (!d) return '';
    const rango = `${fmtFecha(d.desde)} al ${fmtFecha(d.hasta)}`;
    const desc = descripcionFiltros(this.filtros(), this.opciones());
    return desc ? `${rango} · ${desc}` : rango;
  });

  protected readonly pctAprobacion = computed(() => {
    const d = this.datos();
    if (!d || d.total_notas === 0) return 0;
    return Math.round((d.aprobados / d.total_notas) * 100);
  });

  protected readonly porClasificacion = computed(() => {
    const d = this.datos();
    if (!d || d.total_notas === 0) return [];
    return d.por_clasificacion.map(c => ({
      ...c,
      nombre: nombreClasif(c.clasificacion),
      porcentaje: Math.round((c.cantidad / d.total_notas) * 100),
    }));
  });

  protected readonly porModulo = computed<ModuloRendimiento[]>(() => this.datos()?.por_modulo ?? []);

  protected readonly moduloPage = signal(0);
  protected readonly moduloPerPage = signal(10);
  protected readonly moduloPerPageOptions = [10, 20, 50, 100];
  protected readonly porModuloPagina = computed(() => {
    const inicio = this.moduloPage() * this.moduloPerPage();
    return this.porModulo().slice(inicio, inicio + this.moduloPerPage());
  });

  protected onModuloPageChange(event: PageEvent): void {
    this.moduloPage.set(event.pageIndex);
    this.moduloPerPage.set(event.pageSize);
  }

  protected readonly peorModulo = computed(() => {
    const lista = this.porModulo();
    if (lista.length < 2) return null;
    return lista.reduce((peor, m) => (m.promedio < peor.promedio ? m : peor));
  });

  constructor() {
    afterRenderEffect(() => {
      const canvas = this.canvas()?.nativeElement;
      const filas = this.porClasificacion();
      if (!canvas || !filas.length) return;
      this.renderClasificacion(canvas, filas);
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
      encabezadoReporte('Reporte de Rendimiento Académico', periodo, 'portrait') +
      `<div class="kpis">
        <div class="kpi"><b>${d.promedio_general.toFixed(2)}</b><span>Promedio general</span></div>
        <div class="kpi"><b>${this.pctAprobacion()}%</b><span>Aprobación</span></div>
        <div class="kpi"><b>${fmtEntero(d.total_notas)}</b><span>Notas registradas</span></div>
      </div>
      <h2>Distribución por clasificación</h2>` +
      tablaImpresion(
        ['Clasificación', 'Cantidad', '%'],
        d.por_clasificacion.map(c => [
          nombreClasif(c.clasificacion),
          c.cantidad,
          d.total_notas ? Math.round((c.cantidad / d.total_notas) * 100) : 0,
        ]),
        [1, 2],
      ) +
      `<h2>Rendimiento por módulo</h2>` +
      tablaImpresion(
        ['#', 'Módulo', 'Promedio', 'Notas', 'Aprobados', 'Reprobados'],
        d.por_modulo.map((m, i) => [
          i + 1,
          m.nombre,
          m.promedio.toFixed(2),
          m.cantidad,
          m.aprobados,
          m.reprobados,
        ]),
        [0, 2, 3, 4, 5],
      );
    imprimirReporte('Reporte de Rendimiento Académico', html);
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
          this.moduloPage.set(0);
          this.cargando.set(false);
        },
        error: e => {
          this.datos.set(null);
          this.cargando.set(false);
          this.error.set(e.error?.detail || 'No se pudo generar el reporte de rendimiento.');
        },
      });
  }

  private chart?: Chart;

  private renderClasificacion(
    canvas: HTMLCanvasElement,
    filas: { clasificacion: string; cantidad: number; nombre: string }[],
  ): void {
    this.chart?.destroy();
    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: filas.map(c => c.nombre),
        datasets: [
          {
            label: 'Notas',
            data: filas.map(c => c.cantidad),
            backgroundColor: filas.map(c => colorClasif(c.clasificacion)),
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    });
  }
}
