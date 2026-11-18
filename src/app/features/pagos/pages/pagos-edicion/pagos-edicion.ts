import { Component, OnInit, signal, computed, inject, DestroyRef, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { PagoService } from '../../services/pago.service';
import { AlumnoPagosMatrix, CuotaPagos, PagosEdicionData } from '../../models/pago.model';
import { OrdenPagoDialog } from '../orden-pago-dialog/orden-pago-dialog';
import { BoletasAlumnoDialog } from '../boletas-alumno-dialog/boletas-alumno-dialog';
import { ReactivarBecaDialogComponent } from '../../../documentacion/components/reactivar-beca-dialog/reactivar-beca-dialog';
import { AnularBecaDialogComponent } from '../../../documentacion/components/anular-beca-dialog/anular-beca-dialog';
import { TutoriaDialogComponent } from '../../components/tutoria-dialog/tutoria-dialog';
import { RedistribuirDeudaDialogComponent } from '../../components/redistribuir-deuda-dialog/redistribuir-deuda-dialog';
import { AnularRedistribucionDialog } from '../../components/anular-redistribucion-dialog/anular-redistribucion-dialog';
import { RedistribucionService } from '../../services/redistribucion.service';
import { AlumnoRetiradoPendiente, ModuloEdicionOpcion, RedistribucionDeudaResponse } from '../../models/redistribucion.model';
import { AuthService } from '../../../../core/services/auth.service';
import { SortDir, sortItems } from '../../../../core/utils/sort-utils';
import { maxTextWidth } from '../../../../core/utils/measure-text';
import { EdicionContextoComponent } from '../../../../shared/components/edicion-contexto/edicion-contexto';
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../../core/utils/identificador-utils';
import { imprimirInformeEconomico, deudaAlumno as deudaAlumnoUtil } from '../../utils/informe-economico.util';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';

@Component({
  selector: 'app-pagos-edicion',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule,
    EdicionContextoComponent,
  ],
  templateUrl: './pagos-edicion.html',
  styleUrl: './pagos-edicion.css',
})
export class PagosEdicionComponent implements OnInit {
  private service = inject(PagoService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);
  private edicionService = inject(EdicionService);
  private redistribucionService = inject(RedistribucionService);

  @ViewChild('matrizWrap', { read: ElementRef }) private matrizWrap!: ElementRef<HTMLElement>;

  puedeRegistrar = computed(() => this.auth.hasPermiso('pagos.registrar'));
  puedeReactivarBeca = computed(() => this.auth.hasPermiso('becas.reactivar'));
  puedeAnularBeca = computed(() => this.auth.hasPermiso('becas.anular'));
  puedeActivarTutoria = computed(() => this.auth.hasPermiso('pagos.registrar'));
  puedeRedistribuirDeuda = computed(() => this.auth.hasPermiso('deuda.redistribuir'));
  puedeGestionarCompromiso = computed(() => this.auth.hasPermiso('compromisos_pago.gestionar'));

  pendientesRedistribucion = signal<AlumnoRetiradoPendiente[]>([]);
  modulosRedistribucion = signal<ModuloEdicionOpcion[]>([]);
  historialRedistribuciones = signal<RedistribucionDeudaResponse[]>([]);
  showRedistribuciones = signal(false);

  data = signal<PagosEdicionData | null>(null);
  isLoading = signal(true);
  refreshing = signal(false);
  showRetirados = signal(false);
  usuarioSesion = signal('');
  edicionInfo = signal<ProgramaVersionEdicion | null>(null);
  idEdicion = 0;
  alumnoWidth = signal('auto');

  nombreDir = signal<SortDir>('asc');

  matriculaEdicion = computed(() => this.data()?.matricula ?? 0);
  precioEdicion = computed(() => this.data()?.precio ?? 0);

  modulos = computed(() => {
    const mods = this.data()?.modulos ?? [];
    return [...mods].sort((a, b) => a.orden - b.orden);
  });

  alumnos = computed(() => this.data()?.alumnos ?? []);

  activos = computed(() => this.sortAlumnos(this.alumnos().filter(a => a.estado !== 'retirado')));
  retirados = computed(() => this.sortAlumnos(this.alumnos().filter(a => a.estado === 'retirado')));

  filtroDeuda = signal<'' | 'con_deuda' | 'al_dia'>('');
  filtroBeca = signal<'' | 'becados' | 'sin_beca'>('');
  filtroOrden = signal<'' | 'con_orden'>('');
  filtroModulo = signal<number | null>(null);

  tieneBeca(a: AlumnoPagosMatrix): boolean {
    return !!a.beca_activa;
  }

  debeModulo(a: AlumnoPagosMatrix, idDpm: number): boolean {
    const c = this.cuotaDe(a, idDpm);
    return !!c && c.pagado < c.esperado;
  }

  countConDeuda = computed(() => this.activos().filter(a => this.deudaAlumno(a) > 0).length);
  countAlDia = computed(() => this.activos().filter(a => this.deudaAlumno(a) === 0).length);
  countBecados = computed(() => this.activos().filter(a => this.tieneBeca(a)).length);
  countSinBeca = computed(() => this.activos().filter(a => !this.tieneBeca(a)).length);
  countConOrden = computed(() => this.activos().filter(a => !!a.orden_activa).length);

  deudoresPorModulo = computed(() => {
    const activos = this.activos();
    const map = new Map<number, number>();
    for (const m of this.modulos()) {
      let count = 0;
      for (const a of activos) {
        if (this.debeModulo(a, m.id_detalle_programa_modulo)) count++;
      }
      map.set(m.id_detalle_programa_modulo, count);
    }
    return map;
  });

  deudoresDeModulo(idDpm: number): number {
    return this.deudoresPorModulo().get(idDpm) ?? 0;
  }

  tieneFiltrosPagos = computed(() =>
    !!this.filtroDeuda() || !!this.filtroBeca() || !!this.filtroOrden() || this.filtroModulo() !== null);

  activosFiltrados = computed(() => {
    let result = this.activos();
    const deuda = this.filtroDeuda();
    const beca = this.filtroBeca();
    const orden = this.filtroOrden();
    const modulo = this.filtroModulo();
    if (deuda === 'con_deuda') result = result.filter(a => this.deudaAlumno(a) > 0);
    if (deuda === 'al_dia') result = result.filter(a => this.deudaAlumno(a) === 0);
    if (beca === 'becados') result = result.filter(a => this.tieneBeca(a));
    if (beca === 'sin_beca') result = result.filter(a => !this.tieneBeca(a));
    if (orden === 'con_orden') result = result.filter(a => !!a.orden_activa);
    if (modulo !== null) result = result.filter(a => this.debeModulo(a, modulo));
    return result;
  });

  onFiltroDeuda(v: 'con_deuda' | 'al_dia'): void {
    this.filtroDeuda.set(this.filtroDeuda() === v ? '' : v);
  }

  onFiltroBeca(v: 'becados' | 'sin_beca'): void {
    this.filtroBeca.set(this.filtroBeca() === v ? '' : v);
  }

  onFiltroOrden(v: 'con_orden'): void {
    this.filtroOrden.set(this.filtroOrden() === v ? '' : v);
  }

  onFiltroModulo(idDpm: number): void {
    this.filtroModulo.set(this.filtroModulo() === idDpm ? null : idDpm);
  }

  limpiarFiltrosPagos(): void {
    this.filtroDeuda.set('');
    this.filtroBeca.set('');
    this.filtroOrden.set('');
    this.filtroModulo.set(null);
  }

  sortAlumnos(items: AlumnoPagosMatrix[]): AlumnoPagosMatrix[] {
    return sortItems(items, a => `${a.alumno?.apellido || ''} ${a.alumno?.nombre || ''}`, this.nombreDir());
  }

  toggleOrden(): void {
    this.nombreDir.set(this.nombreDir() === 'asc' ? 'desc' : 'asc');
  }

  ngOnInit(): void {
    this.idEdicion = Number(this.route.snapshot.paramMap.get('idEdicion'));
    if (!this.idEdicion) {
      this.router.navigate(['/pagos']);
      return;
    }
    this.cargarDatos();
    this.cargarUsuarioSesion();
    this.cargarEdicionInfo();
    this.cargarRedistribuciones();
  }

  private cargarRedistribuciones(): void {
    if (this.puedeRedistribuirDeuda()) {
      this.redistribucionService.getPendientes(this.idEdicion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (resp) => {
          this.pendientesRedistribucion.set(resp.retirados_pendientes);
          this.modulosRedistribucion.set(resp.modulos);
        },
      });
    }
    this.redistribucionService.getPorEdicion(this.idEdicion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (eventos) => this.historialRedistribuciones.set(eventos),
    });
  }

  abrirRedistribuirDeuda(): void {
    const dialogRef = this.dialog.open(RedistribuirDeudaDialogComponent, {
      width: '620px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: '94vh',
      data: {
        idProgramaVersionEdicion: this.idEdicion,
        retiradosPendientes: this.pendientesRedistribucion(),
        modulos: this.modulosRedistribucion(),
      },
    });
    dialogRef.afterClosed().subscribe((result: boolean | undefined) => {
      if (result) {
        this.cargarDatos();
        this.cargarRedistribuciones();
      }
    });
  }

  anularRedistribucion(r: RedistribucionDeudaResponse): void {
    const dialogRef = this.dialog.open(AnularRedistribucionDialog, {
      width: '480px',
      maxWidth: 'calc(100vw - 32px)',
      data: { redistribucion: r },
    });
    dialogRef.afterClosed().subscribe((result: boolean | undefined) => {
      if (result) {
        this.snackbar.open('Redistribución anulada', 'Cerrar', { duration: 2500 });
        this.cargarDatos();
        this.cargarRedistribuciones();
      }
    });
  }

  private cargarEdicionInfo(): void {
    this.edicionService.getById(this.idEdicion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ed) => this.edicionInfo.set(ed),
      error: () => this.edicionInfo.set(null),
    });
  }

  private cargarUsuarioSesion(): void {
    this.auth.me().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (me) => {
        const nombre = me.profile?.nombre?.trim();
        if (nombre) {
          this.usuarioSesion.set(nombre);
        }
      },
    });
  }

  cargarDatos(): void {
    const primeraCarga = this.data() === null;
    if (primeraCarga) {
      this.isLoading.set(true);
    } else {
      this.refreshing.set(true);
    }
    this.service.getPagosPorEdicion(this.idEdicion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.data.set(data);
        this.isLoading.set(false);
        this.refreshing.set(false);
        requestAnimationFrame(() => this.medirColumnaAlumno());
      },
      error: () => {
        this.isLoading.set(false);
        this.refreshing.set(false);
        this.snackbar.open('Error al cargar pagos', 'Cerrar', { duration: 3000 });
      },
    });
  }

  private medirColumnaAlumno(): void {
    const el = this.matrizWrap?.nativeElement;
    if (!el) return;
    const max = maxTextWidth(Array.from(el.querySelectorAll<HTMLElement>('.alumno-nombre')));
    if (max > 0) {
      const AVATAR = 36, GAP = 10, PADDING = 20;
      this.alumnoWidth.set(`${max + AVATAR + GAP + PADDING + 12}px`);
    }
  }

  cuotaDe(a: AlumnoPagosMatrix, idDpm: number): CuotaPagos | undefined {
    return a.cuotas.find(c => c.id_detalle_programa_modulo === idDpm);
  }

  bubbleClass(pagado: number, esperado: number): string {
    if (esperado <= 0) return 'pago-bubble-vacia';
    const pct = (pagado / esperado) * 100;
    if (pagado <= 0) return 'pago-bubble-vacia';
    if (pct > 100) return 'pago-bubble-sobre';
    if (pct >= 100) return 'pago-bubble-full';
    return 'pago-bubble-parcial';
  }

  pctClamped(pagado: number, esperado: number): number {
    if (esperado <= 0 || pagado <= 0) return 0;
    return Math.min(100, Math.round((pagado / esperado) * 100));
  }

  sobrePagado(pagado: number, esperado: number): boolean {
    return esperado > 0 && pagado > esperado;
  }

  private conSaldo(t: string, pagado: number, esperado: number): string {
    if (this.sobrePagado(pagado, esperado)) {
      return `${t}\nSaldo a favor: ${this.fmt(pagado - esperado)} Bs`;
    }
    return t;
  }

  bubbleTooltip(c: CuotaPagos): string {
    return this.conSaldo(this.entryTooltip(`Cuota ${c.orden} — ${c.nombre}`, c.esperado, c.pagado, c.pct, c.pagos), c.pagado, c.esperado);
  }

  matriculaTooltip(a: AlumnoPagosMatrix): string {
    return this.conSaldo(this.entryTooltip('Matrícula', a.matricula.esperado, a.matricula.pagado, a.matricula.pct, a.matricula.pagos), a.matricula.pagado, a.matricula.esperado);
  }

  private entryTooltip(
    titulo: string,
    esperado: number,
    pagado: number,
    pct: number,
    pagos: { monto: number; fecha_pago: string; estado: string; origen: { edicion: number; anio: number; semestre: number } | null }[],
  ): string {
    const lines = [
      titulo,
      `Pagado ${this.fmt(pagado)} de ${this.fmt(esperado)} Bs (${pct}%)`,
    ];
    for (const p of pagos) {
      const fecha = p.fecha_pago ? new Date(p.fecha_pago).toLocaleDateString('es-BO') : '—';
      let linea = `• ${this.fmt(p.monto)} Bs — ${fecha}`;
      if (p.estado !== 'confirmado') linea += ` (${p.estado})`;
      if (p.origen) linea += ` · desde Ed. ${p.origen.edicion} ${p.origen.anio}/${p.origen.semestre}`;
      lines.push(linea);
    }
    return lines.join('\n');
  }

  pctTotal(a: AlumnoPagosMatrix): number {
    return Math.min(100, Math.round(a.pct_total));
  }

  ringBg(a: AlumnoPagosMatrix): string {
    const p = Math.min(100, Math.round(a.pct_total));
    return `conic-gradient(var(--prom-color) ${p}%, var(--fich-border) 0)`;
  }

  totalTooltip(a: AlumnoPagosMatrix): string {
    return `Pagado ${this.fmt(a.total_pagado)} de ${this.fmt(a.total_esperado)} Bs (${this.pctTotal(a)}%)`;
  }

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  abrirOrden(a: AlumnoPagosMatrix, event: MouseEvent): void {
    event.stopPropagation();
    const dialogRef = this.dialog.open(OrdenPagoDialog, {
      width: '760px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: '94vh',
      panelClass: 'orden-dialog-panel',
      data: {
        alumno: a,
        modulos: this.modulos(),
        matricula: a.matricula.esperado,
        precio: this.data()?.precio ?? 0,
        orden: a.orden_activa,
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  reactivarBeca(a: AlumnoPagosMatrix, event: MouseEvent): void {
    event.stopPropagation();
    const dialogRef = this.dialog.open(ReactivarBecaDialogComponent, {
      width: '480px',
      maxWidth: 'calc(100vw - 32px)',
      data: { idDetalle: a.id_detalle_programa_alumno },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  anularBeca(a: AlumnoPagosMatrix, event: MouseEvent): void {
    event.stopPropagation();
    const dialogRef = this.dialog.open(AnularBecaDialogComponent, {
      width: '480px',
      maxWidth: 'calc(100vw - 32px)',
      data: { idDetalle: a.id_detalle_programa_alumno },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  mostrarActivarTutoria(a: AlumnoPagosMatrix, c: CuotaPagos): boolean {
    return a.tiene_beca_perdida && c.pagado < c.esperado && this.puedeActivarTutoria();
  }

  activarTutoria(a: AlumnoPagosMatrix, c: CuotaPagos, event: MouseEvent): void {
    event.stopPropagation();
    const dialogRef = this.dialog.open(TutoriaDialogComponent, {
      width: '480px',
      maxWidth: 'calc(100vw - 32px)',
      data: {
        idDetalleProgramaAlumno: a.id_detalle_programa_alumno,
        idDetalleProgramaModulo: c.id_detalle_programa_modulo,
        moduloOrden: c.orden,
        moduloNombre: c.nombre,
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  verBoletas(a: AlumnoPagosMatrix, event: MouseEvent): void {
    event.stopPropagation();
    if (!a.alumno) return;
    const dialogRef = this.dialog.open(BoletasAlumnoDialog, {
      width: '760px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: '94vh',
      data: {
        idAlumno: a.alumno.id_alumno,
        idDetalleProgramaAlumno: a.id_detalle_programa_alumno,
        nombre: `${a.alumno.apellido} ${a.alumno.nombre}`,
        edicion: `Edición #${this.idEdicion}`,
        becaActiva: a.beca_activa,
        becaTipo: a.beca_tipo || null,
      },
    });

    dialogRef.afterClosed().subscribe((result: boolean | undefined) => {
      if (result) this.cargarDatos();
    });
  }

  abrirCompromisoPago(a: AlumnoPagosMatrix, event: MouseEvent): void {
    event.stopPropagation();
    this.router.navigate(['/compromisos-pago/generar', a.id_detalle_programa_alumno]);
  }

  iniciales(a: AlumnoPagosMatrix): string {
    const ap = (a.alumno?.apellido || '').trim();
    const nm = (a.alumno?.nombre || '').trim();
    return `${ap.charAt(0)}${nm.charAt(0)}`.toUpperCase() || '—';
  }

  nombreAlumno(a: AlumnoPagosMatrix): string {
    return a.alumno ? `${a.alumno.apellido} ${a.alumno.nombre}` : 'Alumno sin datos';
  }

  identificadorAlumno(a: AlumnoPagosMatrix): string {
    return identificadorAlumno(a.alumno);
  }

  etiquetaIdentificadorAlumno(a: AlumnoPagosMatrix): string {
    return etiquetaIdentificadorAlumno(a.alumno);
  }

  imprimirInforme(): void {
    const data = this.data();
    if (!data) return;
    const ed = this.edicionInfo();
    imprimirInformeEconomico(data, {
      idEdicion: this.idEdicion,
      usuarioSesion: this.usuarioSesion(),
      programa: ed?.programa_version.programa.nombre_programa,
      version: ed?.programa_version.version,
      edicion: ed?.edicion,
      anio: ed?.anio,
      semestre: ed?.semestre,
    });
  }

  deudaAlumno(a: AlumnoPagosMatrix): number {
    return deudaAlumnoUtil(a);
  }

  becaPctLabel(a: AlumnoPagosMatrix): string {
    if (!a.beca_activa && !a.beca_motivo) return '—';
    return a.descuento_aplicado > 0 ? `${a.descuento_aplicado}%` : '—';
  }
}
