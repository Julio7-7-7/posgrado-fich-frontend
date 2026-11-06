import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService, CronogramaEdicion, CronogramaModulo } from '../services/dashboard.service';

const FRASES_DEL_DIA = [
  'Que tengas un gran día de gestión.',
  'Todo bajo control, como siempre.',
  'Un día más para sumar avances.',
  'Vamos por otro día productivo.',
  'La Unidad de Postgrado te espera.',
  'Hoy es un buen día para ponerse al día.',
  'A darle con todo.',
  'Un paso más, un programa mejor.',
];

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule, RouterLink,
    MatButtonModule, MatIconModule, MatCardModule, MatDividerModule,
    MatTooltipModule,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  cantidadPagosHoy = signal(0);
  montoPagosHoy = signal(0);
  inscripcionesHoy = signal(0);
  modulosEnCurso = signal(0);
  resumenCargando = signal(true);

  solicitudesPendientes = signal(0);
  documentacionPendiente = signal(0);
  contratacionesPendientes = signal(0);
  ordenesPendientesCobro = signal(0);
  carpetasFisicasVencidas = signal(0);
  atencionCargando = signal(true);

  // Cada tarjeta de "Requiere tu atención" solo tiene sentido para quien
  // tiene algo que ver con ese dominio — a alguien sin relación con pagos
  // (ej. Adm Académico) no le sirve de nada, y sí le suma ruido/estrés, ver
  // "7 órdenes de pago sin cobrar" que no puede ni le corresponde resolver.
  // Mismo permiso que ya usa nav.config.ts para la ruta de cada ítem.
  puedeVerSolicitudes = computed(() => this.auth.hasPermiso('alumnos.ver'));
  puedeVerDocumentacion = computed(() => this.auth.hasPermiso('documentos.revisar'));
  puedeVerContrataciones = computed(() => this.auth.hasPermiso('contrataciones.ver'));
  puedeVerPagos = computed(() => this.auth.hasPermiso('pagos.ver'));

  tieneAlgunaCategoriaAtencion = computed(() =>
    this.puedeVerSolicitudes() || this.puedeVerDocumentacion()
    || this.puedeVerContrataciones() || this.puedeVerPagos()
  );

  totalAtencion = computed(() =>
    (this.puedeVerSolicitudes() ? this.solicitudesPendientes() : 0)
    + (this.puedeVerDocumentacion() ? this.documentacionPendiente() : 0)
    + (this.puedeVerContrataciones() ? this.contratacionesPendientes() : 0)
    + (this.puedeVerPagos() ? this.ordenesPendientesCobro() : 0)
    + (this.puedeVerDocumentacion() ? this.carpetasFisicasVencidas() : 0)
  );

  cronograma = signal<CronogramaEdicion[]>([]);
  cronogramaCargando = signal(true);

  fechaHoy = '';
  saludo = '';
  fraseDelDia = '';
  nombreUsuario = signal('');

  ngOnInit(): void {
    const hoy = new Date().toLocaleDateString('es-BO', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    });
    this.fechaHoy = hoy.charAt(0).toUpperCase() + hoy.slice(1);
    this.saludo = this.saludoSegunHora();
    this.fraseDelDia = this.elegirFraseDelDia();
    this.cargarNombreUsuario();
    this.cargarResumen();
    this.cargarAtencion();
    this.cargarCronograma();
  }

  private saludoSegunHora(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  }

  private elegirFraseDelDia(): string {
    const inicioAnio = new Date(new Date().getFullYear(), 0, 0).getTime();
    const diaDelAnio = Math.floor((Date.now() - inicioAnio) / 86400000);
    return FRASES_DEL_DIA[diaDelAnio % FRASES_DEL_DIA.length];
  }

  private cargarNombreUsuario(): void {
    this.auth.me().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (me) => {
        const primerNombre = me.profile?.nombre?.trim().split(/\s+/)[0];
        this.nombreUsuario.set(primerNombre || '');
      },
      error: () => this.nombreUsuario.set(''),
    });
  }

  private cargarResumen() {
    this.dashboardService.getStats().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.cantidadPagosHoy.set(data.cantidad_pagos_hoy ?? 0);
        this.montoPagosHoy.set(data.monto_pagos_hoy ?? 0);
        this.inscripcionesHoy.set(data.inscripciones_hoy ?? 0);
        this.modulosEnCurso.set(data.modulos_en_curso ?? 0);
        this.resumenCargando.set(false);
      },
      error: () => this.resumenCargando.set(false),
    });
  }

  private cargarAtencion() {
    this.dashboardService.getAtencion().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.solicitudesPendientes.set(data.solicitudes_pendientes ?? 0);
        this.documentacionPendiente.set(data.documentacion_pendiente ?? 0);
        this.contratacionesPendientes.set(data.contrataciones_pendientes ?? 0);
        this.ordenesPendientesCobro.set(data.ordenes_pendientes_cobro ?? 0);
        this.carpetasFisicasVencidas.set(data.carpetas_fisicas_vencidas ?? 0);
        this.atencionCargando.set(false);
      },
      error: () => this.atencionCargando.set(false),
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

  convertirFecha(fecha: string | null): string {
    if (!fecha) return '—';
    const d = new Date(fecha + 'T12:00:00');
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
}
