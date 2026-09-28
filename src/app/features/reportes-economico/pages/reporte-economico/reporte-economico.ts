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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Chart, registerables } from 'chart.js';
import { AuthService } from '../../../../core/services/auth.service';
import { coincideNombre, nombreApellido } from '../../../../core/utils/nombre-utils';
import {
  Deudor,
  OpcionesReportes,
  ReporteEconomico,
  ReporteFiltros,
  aParams,
  filtrosIniciales,
} from '../../../reportes/models/reporte.model';
import { ReporteOpcionesService } from '../../../reportes/services/reporte-opciones.service';
import { ReporteFiltrosComponent } from '../../../reportes/shared/reporte-filtros/reporte-filtros';
import {
  descripcionFiltros,
  fmtBs,
  fmtEntero,
  fmtFecha,
} from '../../../reportes/utils/reporte-formato';
import {
  encabezadoReporte,
  imprimirReporte,
  tablaImpresion,
} from '../../../reportes/utils/reporte-print';
import { ReporteEconomicoService } from '../../services/reporte-economico.service';

Chart.register(...registerables);

const PALETA_CARRERAS = [
  '#1e3a8a', '#0e7490', '#047857', '#b45309', '#9333ea',
  '#be123c', '#4338ca', '#0369a1', '#7c3aed', '#15803d',
];

type OrdenDeudores = 'saldo' | 'nombre';

@Component({
  selector: 'app-reporte-economico',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatTooltipModule,
    ReporteFiltrosComponent,
  ],
  templateUrl: './reporte-economico.html',
  styleUrl: './reporte-economico.css',
})
export class ReporteEconomicoComponent implements OnInit {
  private readonly api = inject(ReporteEconomicoService);
  private readonly opcionesApi = inject(ReporteOpcionesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);

  protected readonly opciones = signal<OpcionesReportes | null>(null);
  protected readonly filtros = signal<ReporteFiltros>(filtrosIniciales());
  protected readonly datos = signal<ReporteEconomico | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly fmtBs = fmtBs;
  protected readonly fmtEntero = fmtEntero;

  protected readonly columnasResumen = ['programa', 'ingresos', 'deuda', 'deudores'];
  protected readonly columnasCarrera = ['carrera', 'cantidad', 'deuda'];
  protected readonly columnasDeudor = ['alumno', 'carrera', 'programa', 'estado', 'contacto', 'saldo'];

  protected readonly busqueda = signal('');
  protected readonly carreraSeleccionada = signal<string | null>(null);
  protected readonly orden = signal<OrdenDeudores>('saldo');
  protected readonly page = signal(0);
  protected readonly perPage = signal(20);
  protected readonly perPageOptions = [10, 20, 50, 100];

  protected readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly canvasDeuda = viewChild<ElementRef<HTMLCanvasElement>>('canvasDeuda');

  protected readonly puedeGenerar = computed(() => this.auth.hasPermiso('reportes.generar'));
  protected readonly puedeImprimir = computed(() => this.puedeGenerar() && !!this.datos());

  protected readonly subtitulo = computed(() => {
    const d = this.datos();
    const f = this.filtros();
    if (!d) return '';
    const rango = `${fmtFecha(d.desde)} al ${fmtFecha(d.hasta)}`;
    const desc = descripcionFiltros(f, this.opciones());
    return desc ? `${rango} · ${desc}` : rango;
  });

  /** Ingresos y deuda en una sola tabla: antes eran dos y no se comparaban de un vistazo. */
  protected readonly porPrograma = computed(() => {
    const d = this.datos();
    if (!d) return [];
    const ingresos = new Map(d.ingresos.por_programa.map(p => [p.programa, p.monto ?? 0]));
    const deuda = new Map(d.deuda.por_programa.map(p => [p.programa, p.deuda ?? 0]));
    const conteo = new Map<string, number>();
    for (const x of d.deudores) conteo.set(x.programa, (conteo.get(x.programa) ?? 0) + 1);
    return [...new Set([...ingresos.keys(), ...deuda.keys()])]
      .map(programa => ({
        programa,
        ingresos: ingresos.get(programa) ?? 0,
        deuda: deuda.get(programa) ?? 0,
        deudores: conteo.get(programa) ?? 0,
      }))
      .sort((a, b) => b.ingresos + b.deuda - (a.ingresos + a.deuda));
  });

  protected readonly deudores = computed(() => {
    const d = this.datos();
    if (!d) return [];
    const q = this.busqueda().trim();
    const carrera = this.carreraSeleccionada();
    let lista = d.deudores;
    if (carrera) lista = lista.filter(x => (x.carrera ?? 'Sin carrera') === carrera);
    if (q) {
      const nq = q.toLowerCase();
      lista = lista.filter(
        x =>
          coincideNombre(x, q) ||
          (x.ci ?? '').toLowerCase().includes(nq) ||
          (x.celular ?? '').toLowerCase().includes(nq) ||
          (x.correo ?? '').toLowerCase().includes(nq) ||
          x.programa.toLowerCase().includes(nq),
      );
    }
    const orden = this.orden();
    return [...lista].sort((a, b) =>
      orden === 'saldo'
        ? b.saldo - a.saldo
        : `${a.apellido}${a.nombre}`.localeCompare(`${b.apellido}${b.nombre}`),
    );
  });

  protected readonly totalDeudores = computed(() => this.deudores().length);
  protected readonly saldoFiltrado = computed(() =>
    this.deudores().reduce((acc, x) => acc + x.saldo, 0),
  );
  protected readonly deudoresPagina = computed(() => {
    const inicio = this.page() * this.perPage();
    return this.deudores().slice(inicio, inicio + this.perPage());
  });
  protected readonly inicioIndice = computed(() =>
    this.totalDeudores() === 0 ? 0 : this.page() * this.perPage() + 1,
  );

  constructor() {
    afterRenderEffect(() => {
      const canvas = this.canvas()?.nativeElement;
      const d = this.datos();
      if (!canvas || !d || !d.ingresos.por_mes.length) return;
      this.renderIngresosMensuales(canvas, d);
    });

    afterRenderEffect(() => {
      const canvas = this.canvasDeuda()?.nativeElement;
      const d = this.datos();
      if (!canvas || !d || !d.deudores_por_carrera.length) return;
      this.renderDeudaPorCarrera(canvas, d);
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
    this.page.set(0);
    this.carreraSeleccionada.set(null);
    this.cargar();
  }

  protected onBusqueda(v: string): void {
    this.busqueda.set(v);
    this.page.set(0);
  }

  protected ordenarPor(orden: OrdenDeudores): void {
    this.orden.set(orden);
    this.page.set(0);
  }

  protected filtrarPorCarrera(carrera: string): void {
    this.carreraSeleccionada.set(this.carreraSeleccionada() === carrera ? null : carrera);
    this.page.set(0);
  }

  protected onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.perPage.set(event.pageSize);
  }

  protected nombre(d: Deudor): string {
    return nombreApellido(d);
  }

  protected imprimir(): void {
    const d = this.datos();
    if (!d) return;
    const periodo = `Del ${fmtFecha(d.desde)} al ${fmtFecha(d.hasta)}${
      descripcionFiltros(this.filtros(), this.opciones()) ? ' · ' + descripcionFiltros(this.filtros(), this.opciones()) : ''
    }`;
    const html =
      encabezadoReporte('Reporte Económico', periodo, 'landscape') +
      `<div class="kpis">
        <div class="kpi"><b>${fmtBs(d.ingresos.total)}</b><span>Ingresos del periodo</span></div>
        <div class="kpi"><b>${fmtBs(d.deuda.total)}</b><span>Deuda pendiente</span></div>
        <div class="kpi"><b>${fmtEntero(d.deuda.cantidad_deudores)}</b><span>Deudores</span></div>
      </div>
      <h2>Resumen por programa</h2>` +
      tablaImpresion(
        ['Programa', 'Ingresos (Bs)', 'Deuda (Bs)'],
        this.porPrograma().map(p => [p.programa, p.ingresos.toFixed(2), p.deuda.toFixed(2)]),
        [1, 2],
      ) +
      `<h2>Deuda por carrera</h2>` +
      tablaImpresion(
        ['Carrera', 'Deudores', 'Deuda (Bs)'],
        d.deudores_por_carrera.map(g => [g.carrera, g.cantidad, g.deuda.toFixed(2)]),
        [1, 2],
      ) +
      `<h2>Deudores</h2>` +
      tablaImpresion(
        ['Alumno', 'Carrera', 'Programa', 'Estado', 'CI', 'Teléfono', 'Correo', 'Saldo (Bs)'],
        d.deudores.map(x => [
          `${x.apellido} ${x.nombre}`,
          x.carrera ?? 'Sin carrera',
          x.programa,
          x.estado,
          x.ci ?? '—',
          x.celular ?? '—',
          x.correo ?? '—',
          x.saldo.toFixed(2),
        ]),
        [7],
      );
    imprimirReporte('Reporte Económico', html);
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
          this.error.set(e.error?.detail || 'No se pudo generar el reporte económico.');
        },
      });
  }

  private chartIngresos?: Chart;
  private chartDeuda?: Chart;

  private renderIngresosMensuales(canvas: HTMLCanvasElement, d: ReporteEconomico): void {
    this.chartIngresos?.destroy();
    this.chartIngresos = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: d.ingresos.por_mes.map(p => p.periodo),
        datasets: [
          {
            label: 'Ingresos (Bs)',
            data: d.ingresos.por_mes.map(p => p.monto ?? 0),
            backgroundColor: '#15803d',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { callback: v => fmtEntero(Number(v)) } } },
      },
    });
  }

  private renderDeudaPorCarrera(canvas: HTMLCanvasElement, d: ReporteEconomico): void {
    this.chartDeuda?.destroy();
    this.chartDeuda = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: d.deudores_por_carrera.map(g => g.carrera),
        datasets: [
          {
            data: d.deudores_por_carrera.map(g => g.deuda),
            backgroundColor: PALETA_CARRERAS,
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } } },
      },
    });
  }
}
