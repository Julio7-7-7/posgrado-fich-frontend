import { Component, OnInit, signal, computed, inject, DestroyRef, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ProgramaService } from '../../programa/services/programa.service';
import { ProgramaFormComponent } from '../../programa/pages/programa-form/programa-form';
import { DocenteService } from '../../docente/services/docente.service';
import { TipoProgramaService } from '../../tipo-programa/services/tipo-programa.service';
import { AlumnoService } from '../../alumno/services/alumno.service';
import { EdicionService } from '../../edicion/services/edicion.service';
import { DashboardService, CronogramaEdicion, CronogramaModulo } from '../services/dashboard.service';
import { ProgramaVersionEdicion } from '../../edicion/models/edicion.model';
import { mediaUrl } from '../../../core/services/media.service';

interface NavCard {
  path: string;
  icon: string;
  title: string;
  desc: string;
  bg: string;
}

const CARD_STEP = 380;

const STAT_GRADS = [
  'linear-gradient(135deg, #818cf8, #4338ca)',
  'linear-gradient(135deg, #2dd4bf, #0f766e)',
  'linear-gradient(135deg, #a78bfa, #7c3aed)',
  'linear-gradient(135deg, #22d3ee, #0e7490)',
];

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule, RouterLink,
    MatButtonModule, MatIconModule, MatCardModule, MatDividerModule,
    MatTooltipModule, MatSnackBarModule, MatDialogModule,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent implements OnInit {
  private programaService = inject(ProgramaService);
  private docenteService = inject(DocenteService);
  private tipoProgramaService = inject(TipoProgramaService);
  private alumnoService = inject(AlumnoService);
  private edicionService = inject(EdicionService);
  private dashboardService = inject(DashboardService);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  @ViewChild('track', { static: false }) trackRef!: ElementRef<HTMLElement>;


  totalProgramas = signal(0);
  totalDocentes = signal(0);
  totalTipos = signal(0);
  totalAlumnos = signal(0);

  statsCargando = signal(true);
  edicionesCargando = signal(true);

  cronograma = signal<CronogramaEdicion[]>([]);
  cronogramaCargando = signal(true);

  statGrads = STAT_GRADS;

  edicionesActivas = signal<ProgramaVersionEdicion[]>([]);

  fechaHoy = '';

  private offset = 0;
  private autoScrollId: number | null = null;
  private scrollTimeout: ReturnType<typeof setTimeout> | null = null;

  cards: NavCard[] = [
    { path: '/programas', icon: 'menu_book', title: 'Programas', desc: 'Maestrías, diplomados y cursos', bg: 'linear-gradient(135deg, #818cf8, #4338ca)' },
    { path: '/docentes', icon: 'person_pin', title: 'Docentes', desc: 'Banco de docentes y asignaciones', bg: 'linear-gradient(135deg, #2dd4bf, #0f766e)' },
    { path: '/estudiantes', icon: 'people', title: 'Alumnos', desc: 'Inscripciones y perfiles', bg: 'linear-gradient(135deg, #22d3ee, #0e7490)' },
    { path: '/tipos-programa', icon: 'category', title: 'Tipos de Programa', desc: 'Categorías académicas', bg: 'linear-gradient(135deg, #a78bfa, #7c3aed)' },
  ];

  ngOnInit(): void {
    const hoy = new Date().toLocaleDateString('es-BO', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    });
    this.fechaHoy = hoy.charAt(0).toUpperCase() + hoy.slice(1);
    this.cargarStats();
    this.cargarEdiciones();
    this.cargarCronograma();
    this.destroyRef.onDestroy(() => this.detenerAutoScroll());
  }

  abrirNuevoPrograma(): void {
    const ref = this.dialog.open(ProgramaFormComponent, {
      width: '640px',
      data: null,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.cargarStats();
    });
  }

  private cargarStats() {
    this.dashboardService.getStats().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.totalProgramas.set(data.total_programas);
        this.totalDocentes.set(data.total_docentes);
        this.totalTipos.set(data.total_tipos);
        this.totalAlumnos.set(data.total_alumnos);
        this.statsCargando.set(false);
      },
      error: () => this.statsCargando.set(false),
    });
  }

  private cargarEdiciones() {
    this.edicionService.getAll(undefined, true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.edicionesActivas.set(data);
        this.edicionesCargando.set(false);
        setTimeout(() => this.iniciarAutoScroll());
      },
      error: () => {
        this.edicionesCargando.set(false);
        this.snackBar.open('Error al cargar ediciones activas', 'Cerrar', { duration: 4000 });
      },
    });
  }

  private cargarCronograma() {
    this.dashboardService.getCronograma().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        const sinFechas = data.map(e => ({ ...e, modulos: e.modulos ?? [] }));
        this.cronograma.set(sinFechas);
        this.cronogramaCargando.set(false);
      },
      error: () => this.cronogramaCargando.set(false),
    });
  }

  gruposCronograma = computed(() => {
    const map = new Map<number, { programa: string; tipo: string; ediciones: CronogramaEdicion[] }>();
    for (const e of this.cronograma()) {
      const k = e.id_programa ?? 0;
      const g = map.get(k) ?? { programa: e.programa || 'Sin programa', tipo: e.tipo_programa || '', ediciones: [] };
      g.ediciones.push(e);
      map.set(k, g);
    }
    return [...map.values()];
  });

  faseDe(m: CronogramaModulo): string {
    if (m.estado === 'finalizado') return 'done';
    if (m.dias_para_fin !== null) {
      if (m.dias_para_fin <= 3) return 'urgente';
      if (m.dias_para_fin <= 7) return 'atencion';
      if (m.dias_para_fin <= 10) return 'proximo';
      return 'calma';
    }
    if (m.dias_para_inicio !== null && m.dias_para_inicio >= 0) {
      if (m.dias_para_inicio <= 7) return 'proximo';
      return 'calma';
    }
    return 'sin-fechas';
  }

  chipCronograma(m: CronogramaModulo): string {
    const f = this.faseDe(m);
    if (f === 'done') return 'Finalizado';
    if (f === 'urgente') {
      const d = m.dias_para_fin ?? 0;
      return d <= 0 ? 'Termina hoy / venció' : `Termina en ${d} d`;
    }
    if (f === 'atencion') return `Termina en ${m.dias_para_fin} d`;
    if (f === 'proximo') {
      const d = m.dias_para_fin ?? m.dias_para_inicio;
      return d !== null && m.dias_para_fin !== null ? `Termina en ${d} d` : `Empieza en ${d} d`;
    }
    if (f === 'calma') {
      if (m.dias_para_inicio !== null && m.dias_para_inicio >= 0) return `Empieza en ${m.dias_para_inicio} d`;
      if (m.dias_para_fin !== null) return `Termina en ${m.dias_para_fin} d`;
      return 'Sin fechas';
    }
    return 'Sin fechas';
  }

  esModuloActivo(m: CronogramaModulo): boolean {
    if (m.estado === 'finalizado') return false;
    if (m.estado === 'en_curso') return true;
    const s = m.fecha_inicio ? new Date(m.fecha_inicio + 'T00:00:00').getTime() : null;
    const t = m.fecha_fin ? new Date(m.fecha_fin + 'T00:00:00').getTime() : null;
    const now = Date.now();
    if (s === null) return false;
    if (t === null) return now >= s;
    return now >= s && now <= t;
  }

  moduloActivoDe(e: CronogramaEdicion): CronogramaModulo | null {
    return e.modulos.find(m => this.esModuloActivo(m)) ?? null;
  }

  proximoModuloDe(e: CronogramaEdicion): CronogramaModulo | null {
    return e.modulos.find(m => !this.esModuloActivo(m) && m.estado !== 'finalizado') ?? null;
  }

  modulosCursados(e: CronogramaEdicion): number {
    return e.modulos.filter(m => m.estado === 'finalizado').length;
  }

  progresoModuloActivo(m: CronogramaModulo): number | null {
    if (!m.fecha_inicio || !m.fecha_fin) return null;
    const s = new Date(m.fecha_inicio + 'T00:00:00').getTime();
    const t = new Date(m.fecha_fin + 'T00:00:00').getTime();
    if (t <= s) return null;
    return Math.max(0, Math.min(100, Math.round(((Date.now() - s) / (t - s)) * 100)));
  }

  irAModuloEspecifico(e: CronogramaEdicion, m: CronogramaModulo | null): void {
    if (!e.id_programa_version) return;
    this.router.navigate(
      ['/programas', e.id_programa ?? 0, 'versiones', e.id_programa_version, 'ediciones', e.id_programa_version_edicion, 'modulos'],
      m ? { queryParams: { destacar: m.id_detalle_programa_modulo } } : undefined,
    );
  }

  estadoEdicionLabel(s: string): string {
    if (s === 'en_curso') return 'En curso';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  irAModulosCron(e: CronogramaEdicion): void {
    if (!e.id_programa_version) return;
    this.router.navigate([
      '/programas', e.id_programa ?? 0,
      'versiones', e.id_programa_version,
      'ediciones', e.id_programa_version_edicion,
      'modulos',
    ]);
  }

  getFotoUrl(foto: string | null): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }

  getBannerGradient(estado: string): string {
    switch (estado) {
      case 'en_curso': return 'linear-gradient(135deg, #0d9488, #0f766e)';
      case 'programado': return 'linear-gradient(135deg, #1e3a8a, #1e40af)';
      case 'reprogramado': return 'linear-gradient(135deg, #ca8a04, #a16207)';
      case 'finalizado': return 'linear-gradient(135deg, #64748b, #475569)';
      default: return 'linear-gradient(135deg, #1e3a8a, #7c3aed)';
    }
  }

  private get track(): HTMLElement | null {
    return this.trackRef?.nativeElement ?? null;
  }

  private get totalWidth(): number {
    return this.edicionesActivas().length * CARD_STEP;
  }

  private aplicarTransform(): void {
    const el = this.track;
    if (el) el.style.transform = `translateX(${this.offset}px)`;
  }

  scrollCarousel(dir: number): void {
    this.detenerAutoScroll();
    this.offset += dir * CARD_STEP;
    this.clampOffset();
    this.aplicarTransform();
    if (this.scrollTimeout) clearTimeout(this.scrollTimeout);
    this.scrollTimeout = setTimeout(() => this.iniciarAutoScroll(), 2500);
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.detenerAutoScroll();
    this.offset -= event.deltaY || event.deltaX;
    this.clampOffset();
    this.aplicarTransform();
    if (this.scrollTimeout) clearTimeout(this.scrollTimeout);
    this.scrollTimeout = setTimeout(() => this.iniciarAutoScroll(), 1800);
  }

  private clampOffset(): void {
    const max = 0;
    const min = -this.totalWidth;
    this.offset = Math.max(min, Math.min(max, this.offset));
  }

  private iniciarAutoScroll(): void {
    this.detenerAutoScroll();
    if (!this.track || this.totalWidth === 0) return;
    if (!this.motionOk()) return;
    const step = () => {
      this.offset -= 0.5;
      if (this.offset <= -this.totalWidth) {
        this.offset = 0;
      }
      this.aplicarTransform();
      this.autoScrollId = requestAnimationFrame(step);
    };
    this.autoScrollId = requestAnimationFrame(step);
  }

  private motionOk(): boolean {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private detenerAutoScroll(): void {
    if (this.autoScrollId !== null) {
      cancelAnimationFrame(this.autoScrollId);
      this.autoScrollId = null;
    }
    if (this.scrollTimeout !== null) {
      clearTimeout(this.scrollTimeout);
      this.scrollTimeout = null;
    }
  }

  irAModulos(edicion: ProgramaVersionEdicion): void {
    const programa = edicion.programa_version.programa;
    this.router.navigate([
      '/programas', programa.id_programa,
      'versiones', edicion.programa_version.id_programa_version,
      'ediciones', edicion.id_programa_version_edicion,
      'modulos',
    ]);
  }

  convertirFecha(fecha: string | null): string {
    if (!fecha) return '—';
    const d = new Date(fecha + 'T12:00:00');
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
}
