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
import { shareReplay } from 'rxjs';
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
  ReporteDeuda,
  ReporteDeudores,
  ReporteFiltros,
  ReporteIngresos,
  SegmentoFiltro,
  aParamsConSegmento,
  filtrosIniciales,
  segmentoVacio,
} from '../../../reportes/models/reporte.model';
import { ReporteOpcionesService } from '../../../reportes/services/reporte-opciones.service';
import { ReporteFiltrosComponent } from '../../../reportes/shared/reporte-filtros/reporte-filtros';
import { ReporteSegmentoFiltroComponent } from '../../../reportes/shared/reporte-segmento-filtro/reporte-segmento-filtro';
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
  '#1e3a8a', '#0e7490', '#047857', '#b45309', '#9333ea', '#be123c', '#4338ca',
];
const COLOR_OTROS = '#94a3b8';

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
    ReporteSegmentoFiltroComponent,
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

  protected readonly fmtBs = fmtBs;
  protected readonly fmtEntero = fmtEntero;

  protected readonly columnasPrograma = ['programa', 'ingresos', 'porcentaje'];
  protected readonly columnasCarrera = ['carrera', 'cantidad', 'deuda', 'porcentaje'];
  protected readonly columnasDeudor = ['alumno', 'carrera', 'programa', 'estado', 'contacto', 'saldo'];

  protected readonly puedeGenerar = computed(() => this.auth.hasPermiso('reportes.generar'));

  // ---- Sección Ingresos ----
  protected readonly segmentoIngresos = signal<SegmentoFiltro>(segmentoVacio());
  protected readonly ingresosData = signal<ReporteIngresos | null>(null);
  protected readonly ingresosCargando = signal(true);
  protected readonly ingresosError = signal<string | null>(null);
  protected readonly canvasIngresos = viewChild<ElementRef<HTMLCanvasElement>>('canvasIngresos');

  protected readonly porPrograma = computed(() => {
    const d = this.ingresosData();
    if (!d) return [];
    const total = d.ingresos.total || 1;
    return [...d.ingresos.por_programa]
      .map(p => ({ programa: p.programa, ingresos: p.monto ?? 0, porcentaje: ((p.monto ?? 0) / total) * 100 }))
      .sort((a, b) => b.ingresos - a.ingresos);
  });

  // ---- Sección Distribución de deuda ----
  protected readonly segmentoDistribucion = signal<SegmentoFiltro>(segmentoVacio());
  protected readonly distribucionData = signal<ReporteDeuda | null>(null);
  protected readonly distribucionCargando = signal(true);
  protected readonly distribucionError = signal<string | null>(null);
  protected readonly canvasDeuda = viewChild<ElementRef<HTMLCanvasElement>>('canvasDeuda');

  // ---- Sección Deuda por carrera ----
  protected readonly segmentoCarrera = signal<SegmentoFiltro>(segmentoVacio());
  protected readonly carreraData = signal<ReporteDeuda | null>(null);
  protected readonly carreraCargando = signal(true);
  protected readonly carreraError = signal<string | null>(null);

  protected readonly porCarrera = computed(() => {
    const d = this.carreraData();
    if (!d) return [];
    const total = d.deuda.total || 1;
    return [...d.deudores_por_carrera]
      .map(g => ({ ...g, porcentaje: (g.deuda / total) * 100 }))
      .sort((a, b) => b.deuda - a.deuda);
  });

  // ---- Sección Deudores ----
  protected readonly segmentoDeudores = signal<SegmentoFiltro>(segmentoVacio());
  protected readonly deudoresData = signal<ReporteDeudores | null>(null);
  protected readonly deudoresCargando = signal(true);
  protected readonly deudoresError = signal<string | null>(null);

  protected readonly busqueda = signal('');
  protected readonly carreraSeleccionada = signal<string | null>(null);
  protected readonly orden = signal<OrdenDeudores>('saldo');
  protected readonly page = signal(0);
  protected readonly perPage = signal(20);
  protected readonly perPageOptions = [10, 20, 50, 100];

  protected readonly deudores = computed(() => {
    const d = this.deudoresData();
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

  protected readonly subtitulo = computed(() => {
    const f = this.filtros();
    const desc = descripcionFiltros(f, this.opciones());
    const rango = `${fmtFecha(this.isoDesde())} al ${fmtFecha(this.isoHasta())}`;
    return desc ? `${rango} · ${desc}` : rango;
  });

  protected readonly puedeImprimir = computed(
    () => this.puedeGenerar() && !!this.ingresosData() && !!this.carreraData() && !!this.deudoresData(),
  );

  private isoDesde(): string {
    const f = this.filtros();
    return `${f.desde.getFullYear()}-${String(f.desde.getMonth() + 1).padStart(2, '0')}-${String(f.desde.getDate()).padStart(2, '0')}`;
  }
  private isoHasta(): string {
    const f = this.filtros();
    return `${f.hasta.getFullYear()}-${String(f.hasta.getMonth() + 1).padStart(2, '0')}-${String(f.hasta.getDate()).padStart(2, '0')}`;
  }

  constructor() {
    afterRenderEffect(() => {
      const canvas = this.canvasIngresos()?.nativeElement;
      const d = this.ingresosData();
      if (!canvas || !d || !d.ingresos.por_mes.length) return;
      this.renderIngresosMensuales(canvas, d);
    });

    afterRenderEffect(() => {
      const canvas = this.canvasDeuda()?.nativeElement;
      const d = this.distribucionData();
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
        error: () => {
          this.ingresosError.set('No se pudieron cargar los programas y carreras del reporte.');
          this.ingresosCargando.set(false);
          this.distribucionCargando.set(false);
          this.carreraCargando.set(false);
          this.deudoresCargando.set(false);
        },
      });
    this.cargarTodo();
  }

  /** Cambió el filtro general (periodo/carrera/modalidad/programa base): recarga las 4 secciones. */
  protected onFiltrosCambio(): void {
    this.page.set(0);
    this.carreraSeleccionada.set(null);
    this.cargarTodo();
  }

  protected onSegmentoIngresosCambio(): void {
    this.cargarIngresos();
  }
  protected onSegmentoDistribucionCambio(): void {
    this.cargarDistribucion();
  }
  protected onSegmentoCarreraCambio(): void {
    this.cargarCarrera();
  }
  protected onSegmentoDeudoresCambio(): void {
    this.page.set(0);
    this.carreraSeleccionada.set(null);
    this.cargarDeudores();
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
    const ing = this.ingresosData();
    const car = this.carreraData();
    const deu = this.deudoresData();
    if (!ing || !car || !deu) return;
    const periodo = `Del ${fmtFecha(this.isoDesde())} al ${fmtFecha(this.isoHasta())}${
      descripcionFiltros(this.filtros(), this.opciones()) ? ' · ' + descripcionFiltros(this.filtros(), this.opciones()) : ''
    }`;
    const html =
      encabezadoReporte('Reporte Económico', periodo, 'landscape') +
      `<div class="kpis">
        <div class="kpi"><b>${fmtBs(ing.ingresos.total)}</b><span>Ingresos del periodo</span></div>
        <div class="kpi"><b>${fmtBs(car.deuda.total)}</b><span>Deuda pendiente</span></div>
        <div class="kpi"><b>${fmtEntero(car.deuda.cantidad_deudores)}</b><span>Deudores</span></div>
      </div>
      <h2>Ingresos por programa</h2>` +
      tablaImpresion(
        ['Programa', 'Ingresos (Bs)'],
        this.porPrograma().map(p => [p.programa, p.ingresos.toFixed(2)]),
        [1],
      ) +
      `<h2>Deuda por carrera</h2>` +
      tablaImpresion(
        ['Carrera', 'Deudores', 'Deuda (Bs)'],
        car.deudores_por_carrera.map(g => [g.carrera, g.cantidad, g.deuda.toFixed(2)]),
        [1, 2],
      ) +
      `<h2>Deudores</h2>` +
      tablaImpresion(
        ['Alumno', 'Carrera', 'Programa', 'Estado', 'CI', 'Teléfono', 'Correo', 'Saldo (Bs)'],
        deu.deudores.map(x => [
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

  private cargarTodo(): void {
    this.cargarIngresos();
    this.cargarDistribucion();
    this.cargarCarrera();
    this.cargarDeudores();
  }

  private cargarIngresos(): void {
    this.ingresosCargando.set(true);
    this.ingresosError.set(null);
    this.api
      .ingresos(aParamsConSegmento(this.filtros(), this.segmentoIngresos()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => {
          this.ingresosData.set(r);
          this.ingresosCargando.set(false);
        },
        error: e => {
          this.ingresosData.set(null);
          this.ingresosCargando.set(false);
          this.ingresosError.set(e.error?.detail || 'No se pudo cargar Ingresos.');
        },
      });
  }

  /**
   * "Distribución de deuda" y "Deuda por carrera" son dos vistas del mismo endpoint
   * (/reportes/economico/deuda). Si ambas secciones quedan con el mismo filtro
   * efectivo (el caso común: ninguna tiene un segmento propio activo), se evita
   * duplicar la consulta — la query de deudores hace bastante trabajo en el backend.
   */
  private deudaCache: { clave: string; obs: ReturnType<ReporteEconomicoService['deuda']> } | null = null;

  private fetchDeuda(params: ReturnType<typeof aParamsConSegmento>) {
    const clave = JSON.stringify(params);
    if (!this.deudaCache || this.deudaCache.clave !== clave) {
      this.deudaCache = { clave, obs: this.api.deuda(params).pipe(shareReplay({ bufferSize: 1, refCount: false })) };
    }
    return this.deudaCache.obs;
  }

  private cargarDistribucion(): void {
    this.distribucionCargando.set(true);
    this.distribucionError.set(null);
    this.fetchDeuda(aParamsConSegmento(this.filtros(), this.segmentoDistribucion()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => {
          this.distribucionData.set(r);
          this.distribucionCargando.set(false);
        },
        error: e => {
          this.distribucionData.set(null);
          this.distribucionCargando.set(false);
          this.distribucionError.set(e.error?.detail || 'No se pudo cargar la distribución de deuda.');
        },
      });
  }

  private cargarCarrera(): void {
    this.carreraCargando.set(true);
    this.carreraError.set(null);
    this.fetchDeuda(aParamsConSegmento(this.filtros(), this.segmentoCarrera()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => {
          this.carreraData.set(r);
          this.carreraCargando.set(false);
        },
        error: e => {
          this.carreraData.set(null);
          this.carreraCargando.set(false);
          this.carreraError.set(e.error?.detail || 'No se pudo cargar la deuda por carrera.');
        },
      });
  }

  private cargarDeudores(): void {
    this.deudoresCargando.set(true);
    this.deudoresError.set(null);
    this.api
      .deudores(aParamsConSegmento(this.filtros(), this.segmentoDeudores()))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: r => {
          this.deudoresData.set(r);
          this.deudoresCargando.set(false);
        },
        error: e => {
          this.deudoresData.set(null);
          this.deudoresCargando.set(false);
          this.deudoresError.set(e.error?.detail || 'No se pudo cargar Deudores.');
        },
      });
  }

  private chartIngresos?: Chart;
  private chartDeuda?: Chart;

  private renderIngresosMensuales(canvas: HTMLCanvasElement, d: ReporteIngresos): void {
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
            maxBarThickness: 46,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => fmtBs(Number(ctx.raw)) } },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            ticks: { callback: v => fmtEntero(Number(v)) },
            grid: { color: 'rgba(15, 23, 42, 0.06)' },
          },
        },
      },
    });
  }

  /** Top 7 carreras por deuda + "Otros" agrupando el resto — un donut con 14
   * sectores finitos y su leyenda propia es ilegible (el motivo de este
   * cambio: AGENTS.md pedía justo arreglar ese caos). La tabla de al lado
   * sigue mostrando el desglose completo, sin agrupar — el donut es solo
   * la vista rápida. */
  private renderDeudaPorCarrera(canvas: HTMLCanvasElement, d: ReporteDeuda): void {
    this.chartDeuda?.destroy();
    const ordenado = [...d.deudores_por_carrera].sort((a, b) => b.deuda - a.deuda);
    const top = ordenado.slice(0, 7);
    const resto = ordenado.slice(7);
    const otros = resto.reduce((acc, g) => acc + g.deuda, 0);

    const labels = top.map(g => g.carrera);
    const data = top.map(g => g.deuda);
    const colores = PALETA_CARRERAS.slice(0, top.length);
    if (otros > 0) {
      labels.push(`Otros (${resto.length} carreras)`);
      data.push(otros);
      colores.push(COLOR_OTROS);
    }

    this.chartDeuda = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data, backgroundColor: colores, borderWidth: 2, borderColor: '#fff' }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => `${ctx.label}: ${fmtBs(Number(ctx.raw))}` } },
        },
      },
    });
  }
}
