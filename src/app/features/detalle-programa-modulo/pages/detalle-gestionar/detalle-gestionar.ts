import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, forkJoin, switchMap, Observable } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';

import { DetalleService } from '../../services/detalle.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { HorarioService } from '../../../horario/services/horario.service';
import { DisposicionHorasService } from '../../../disposicion-horas/services/disposicion-horas.service';
import { DisposicionHoras } from '../../../disposicion-horas/models/disposicion-horas.model';
import { DetalleProgramaModulo, DetalleUpdate } from '../../models/detalle.model';
import { Horario, HorarioCreate, HorarioUpdate } from '../../../horario/models/horario.model';
import { HorarioDialogComponent, HorarioDialogData } from '../../../horario/components/horario-dialog/horario-dialog';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { ConfirmCambiosDialogComponent, ConfirmCambiosData, CambioResumen } from '../../../../shared/components/confirm-cambios-dialog/confirm-cambios-dialog';
import { aFechaString, aFechaDisplay, isoAString, aDate } from '../../../../core/utils/date-utils';
import { AuthService } from '../../../../core/services/auth.service';

interface PendingCreate { type: 'crear'; tempId: number; data: HorarioCreate; }
interface PendingUpdate { type: 'actualizar'; id: number; data: HorarioUpdate; }
interface PendingDelete { type: 'eliminar'; id: number; }
interface PendingReactivar { type: 'reactivar'; id: number; }
type PendingAction = PendingCreate | PendingUpdate | PendingDelete | PendingReactivar;

@Component({
  selector: 'app-detalle-gestionar',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatButtonModule, MatIconModule, MatTooltipModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatRadioModule, MatDatepickerModule, MatProgressSpinnerModule,
    MatSnackBarModule, MatDividerModule, MatDialogModule,
  ],
  templateUrl: './detalle-gestionar.html',
  styleUrl: './detalle-gestionar.css',
})
export class DetalleGestionarComponent implements OnInit {
  private fb = inject(FormBuilder);
  private detalleService = inject(DetalleService);
  private horarioService = inject(HorarioService);
  private disposicionHorasService = inject(DisposicionHorasService);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private navBack = inject(NavigationBackService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);

  puedeVerNotas = computed(() => this.auth.hasPermiso('notas.ver'));

  private readonly ESTADO_TRANSICIONES: Record<string, string[]> = {
    programado: ['en_curso'],
    en_curso: ['reprogramado', 'finalizado'],
    reprogramado: ['en_curso'],
    finalizado: [],
  };

  private readonly DIA_JS: Record<string, number> = {
    domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
  };

  fechaFinManual = false;

  disposicionActiva = signal<DisposicionHoras | null>(null);
  /** diasMinimos: piso de días corridos de calendario — de la disposición de
      horas activa del tipo de programa. 30 es solo un valor de arranque
      mientras carga, nunca un piso de negocio real. */
  diasMinimos = computed(() => this.disposicionActiva()?.dias_minimos_modulo ?? 30);

  // Espejo en signal de fecha_inicio/fecha_fin del form — los FormControl no
  // son signals, así que `resumenHoras` (computed) necesita esto para
  // reaccionar a los cambios de fecha igual que reacciona a horariosVisibles().
  fechaInicioSig = signal<Date | null>(null);
  private fechaFinSig = signal<Date | null>(null);

  /** Horas de una franja día/hora (ej. "20:00"-"22:00" -> 2). */
  private horasDeFranja(horaIni: string, horaFin: string): number {
    const [hi, mi] = horaIni.split(':').map(Number);
    const [hf, mf] = horaFin.split(':').map(Number);
    return (hf * 60 + mf - (hi * 60 + mi)) / 60;
  }

  /** Suma horas por día de la semana (0=domingo..6=sábado, como Date.getDay())
      a partir del patrón semanal recurrente armado en horariosVisibles(). */
  private horasPorDiaSemana(horarios: Horario[]): Map<number, number> {
    const map = new Map<number, number>();
    for (const h of horarios) {
      if (h.estado === 'cancelado') continue;
      const dow = this.DIA_JS[h.dia];
      const horas = this.horasDeFranja(h.hora_ini, h.hora_fin);
      map.set(dow, (map.get(dow) ?? 0) + horas);
    }
    return map;
  }

  /** Cuenta cuántas veces cae cada día programado entre fechaInicio y
      fechaFin (ambas inclusive) y suma sus horas — días corridos reales. */
  private calcularHorasCubiertas(horarios: Horario[], fechaInicio: Date, fechaFin: Date): number {
    const porDia = this.horasPorDiaSemana(horarios);
    if (porDia.size === 0) return 0;
    let total = 0;
    const d = new Date(fechaInicio);
    while (d <= fechaFin) {
      total += porDia.get(d.getDay()) ?? 0;
      d.setDate(d.getDate() + 1);
    }
    return total;
  }

  /** Primera fecha en la que el patrón semanal ya cubre horasRequeridas, sin
      bajar nunca del piso diasMinimos — null si el patrón está vacío o nunca
      alcanza (ej. 0 horas/semana). */
  private calcularFechaFinSugerida(
    horarios: Horario[], fechaInicio: Date, horasRequeridas: number, diasMinimos: number,
  ): Date | null {
    const porDia = this.horasPorDiaSemana(horarios);
    if (porDia.size === 0 || horasRequeridas <= 0) return null;
    let acumulado = 0;
    const d = new Date(fechaInicio);
    let dias = 0;
    const MAX_DIAS = 3650;
    while (acumulado < horasRequeridas && dias < MAX_DIAS) {
      acumulado += porDia.get(d.getDay()) ?? 0;
      if (acumulado >= horasRequeridas) break;
      d.setDate(d.getDate() + 1);
      dias++;
    }
    if (acumulado < horasRequeridas) return null;
    const piso = new Date(fechaInicio);
    piso.setDate(piso.getDate() + diasMinimos);
    return d > piso ? d : piso;
  }

  /** Resumen en vivo: horas que el horario arma hoy cubre vs. las horas
      académicas que exige el módulo, con la fecha fin sugerida — se
      recalcula solo (es un computed) ante cualquier cambio de horarios o
      fechas, sin pegarle al backend. La validación real/autoritativa es la
      del backend al guardar. */
  resumenHoras = computed(() => {
    const d = this.detalle();
    const fi = this.fechaInicioSig();
    if (!d) return null;
    const horasRequeridas = d.modulo.horas_academicas;
    const horarios = this.horariosVisibles().filter(h => h.estado !== 'cancelado');
    const ff = this.fechaFinSig();
    const horasCubiertas = fi && ff ? this.calcularHorasCubiertas(horarios, fi, ff) : 0;
    const fechaFinSugerida = fi
      ? this.calcularFechaFinSugerida(horarios, fi, horasRequeridas, this.diasMinimos())
      : null;
    return {
      horasRequeridas,
      horasCubiertas,
      cumple: horasCubiertas >= horasRequeridas,
      fechaFinSugerida,
      sinHorarios: horarios.length === 0,
    };
  });

  form: FormGroup;
  detalle = signal<DetalleProgramaModulo | null>(null);
  hermanos = signal<DetalleProgramaModulo[]>([]);
  cargandoDatos = signal(true);
  horarios = signal<Horario[]>([]);
  pendingActions = signal<PendingAction[]>([]);
  saving = signal(false);

  /** Fecha mínima para fecha_inicio (edición + hermano anterior) */
  minFechaInicio = computed<Date | null>(() => {
    const d = this.detalle();
    if (!d) return null;
    const edStart = d.fecha_inicio_edicion ? this.parseDate(d.fecha_inicio_edicion) : null;
    const prevEnd = this.fechaFinHermanoAnterior();
    if (edStart && prevEnd) return edStart > prevEnd ? edStart : prevEnd;
    return edStart || prevEnd || null;
  });

  /** Fecha máxima para fecha_inicio (no después del fin de edición) */
  maxFechaInicio = computed<Date | null>(() => {
    const d = this.detalle();
    return d?.fecha_fin_edicion ? this.parseDate(d.fecha_fin_edicion) : null;
  });

  /** Fecha máxima para fecha_fin (edición + hermano siguiente) */
  maxFechaFin = computed<Date | null>(() => {
    const d = this.detalle();
    const edEnd = d?.fecha_fin_edicion ? this.parseDate(d.fecha_fin_edicion) : null;
    const nextStart = this.fechaInicioHermanoSiguiente();
    if (edEnd && nextStart) return edEnd < nextStart ? edEnd : nextStart;
    return edEnd || nextStart || null;
  });

  private fechaFinHermanoAnterior(): Date | null {
    const d = this.detalle();
    if (!d) return null;
    const anterior = this.hermanos()
      .filter(h => h.orden < d.orden && h.fecha_fin)
      .sort((a, b) => b.orden - a.orden)[0];
    if (!anterior?.fecha_fin) return null;
    const fin = aDate(anterior.fecha_fin);
    if (!fin) return null;
    fin.setDate(fin.getDate() + 1);
    return fin;
  }

  private fechaInicioHermanoSiguiente(): Date | null {
    const d = this.detalle();
    if (!d) return null;
    const siguiente = this.hermanos()
      .filter(h => h.orden > d.orden && h.fecha_inicio)
      .sort((a, b) => a.orden - b.orden)[0];
    if (!siguiente?.fecha_inicio) return null;
    const inicio = aDate(siguiente.fecha_inicio);
    if (!inicio) return null;
    inicio.setDate(inicio.getDate() - 1);
    return inicio;
  }

  private parseDate(s: string | null): Date | null {
    if (!s) return null;
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  horariosVisibles = computed(() => {
    const base = this.horarios();
    const actions = this.pendingActions();

    const deletedIds = new Set(
      actions.filter(a => a.type === 'eliminar').map(a => (a as PendingDelete).id)
    );

    const updates = new Map<number, Partial<Horario>>();
    for (const a of actions) {
      if (a.type === 'actualizar') updates.set(a.id, { ...(a as PendingUpdate).data } as any);
      if (a.type === 'reactivar') {
        const prev = updates.get(a.id) || {};
        updates.set(a.id, { ...prev, estado: 'activo' });
      }
    }

    const items: Horario[] = base
      .filter(h => !deletedIds.has(h.id_horario))
      .map(h => {
        const upd = updates.get(h.id_horario);
        return upd ? { ...h, ...upd } : h;
      });

    for (const a of actions) {
      if (a.type === 'crear') {
        const c = a as PendingCreate;
        items.push({
          id_horario: c.tempId,
          id_detalle_programa_modulo: c.data.id_detalle_programa_modulo,
          dia: c.data.dia,
          hora_ini: c.data.hora_ini,
          hora_fin: c.data.hora_fin,
          aula: c.data.aula ?? null,
          estado: 'activo',
          created_at: '',
          updated_at: '',
        });
      }
    }

    const ORDEN_DIAS: Record<string, number> = {
      lunes: 1, martes: 2, miercoles: 3, jueves: 4,
      viernes: 5, sabado: 6, domingo: 7,
    };
    return items.sort((a, b) => (ORDEN_DIAS[a.dia] ?? 99) - (ORDEN_DIAS[b.dia] ?? 99));
  });

  horariosChanged = computed(() => this.pendingActions().length > 0);

  conflictosHorarios = computed(() => {
    const items = this.horariosVisibles().filter(h => h.estado !== 'cancelado');
    const conflictIds = new Set<number>();
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (a.dia === b.dia && a.hora_ini < b.hora_fin && a.hora_fin > b.hora_ini) {
          conflictIds.add(a.id_horario);
          conflictIds.add(b.id_horario);
        }
      }
    }
    return conflictIds;
  });

  estadoOriginal = '';
  fechaInicioOriginal: string | null = null;
  fechaFinOriginal: string | null = null;
  modalidadOriginal: string | null = null;

  readonly modalidadesDisponibles = [
    { value: 'presencial', label: 'Presencial' },
    { value: 'virtual', label: 'Virtual' },
    { value: 'semipresencial', label: 'Semipresencial' },
  ];

  modalidadLabel(modalidad: string | null): string {
    return this.modalidadesDisponibles.find(m => m.value === modalidad)?.label ?? '—';
  }

  estadosDisponibles = computed(() => {
    const d = this.detalle();
    if (!d) return [];
    const permitidos = this.ESTADO_TRANSICIONES[d.estado] ?? [];
    const fechasModificadas = this.estadoOriginal === 'en_curso' && this.fechasChanged;
    return [
      {
        value: d.estado,
        label: this.etiquetaEstado(d.estado),
        actual: true,
        disabled: fechasModificadas && d.estado === 'en_curso',
      },
      ...permitidos.map(v => ({
        value: v,
        label: this.etiquetaEstado(v),
        actual: false,
        disabled: false,
      })),
    ];
  });

  get estadoChanged(): boolean {
    return this.form.value.nuevo_estado !== this.estadoOriginal;
  }

  get fechasChanged(): boolean {
    const v = this.form.value;
    return aFechaString(v.fecha_inicio) !== this.fechaInicioOriginal
        || aFechaString(v.fecha_fin) !== this.fechaFinOriginal;
  }

  get modalidadChanged(): boolean {
    return (this.form.value.modalidad || null) !== this.modalidadOriginal;
  }

  get tieneCambiosDetalle(): boolean {
    return this.estadoChanged || this.fechasChanged;
  }

  /** Incluye modalidad además de estado/fechas — a diferencia de
      tieneCambiosDetalle, NO exige motivo ni dispara el diálogo de
      confirmación (ver motivoRequerido/guardar()); solo determina si hace
      falta mandar el PATCH al detalle en ejecutarGuardar(). */
  get debeActualizarDetalle(): boolean {
    return this.tieneCambiosDetalle || this.modalidadChanged;
  }

  get tieneCambios(): boolean {
    return this.debeActualizarDetalle || this.horariosChanged();
  }

  get motivoRequerido(): boolean {
    return this.tieneCambiosDetalle;
  }

  get puedeGuardar(): boolean {
    if (!this.tieneCambios || this.saving()) return false;
    if (!this.motivoRequerido) return true;
    const mot = this.form.get('motivo')?.value || '';
    return mot.length >= 5;
  }

  constructor() {
    this.form = this.fb.group({
      nuevo_estado: ['', Validators.required],
      fecha_inicio: [null],
      fecha_fin: [null],
      modalidad: [null],
      motivo: [''],
    });
  }

  ngOnInit(): void {
    const detalleId = this.route.snapshot.paramMap.get('detalleId');
    if (!detalleId) {
      this.snackbar.open('Detalle no especificado', 'Cerrar', { duration: 4000 });
      this.volverAlCarrusel();
      return;
    }
    this.cargarDetalle(+detalleId);
  }

  private cargarDetalle(id: number) {
    this.cargandoDatos.set(true);
    this.detalleService.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.detalle.set(data);
        this.estadoOriginal = data.estado;
        this.fechaInicioOriginal = data.fecha_inicio;
        this.fechaFinOriginal = data.fecha_fin;
        this.modalidadOriginal = data.modalidad;
        this.form.patchValue({
          nuevo_estado: data.estado,
          fecha_inicio: aDate(data.fecha_inicio),
          fecha_fin: aDate(data.fecha_fin),
          modalidad: data.modalidad,
          motivo: '',
        });
        this.fechaInicioSig.set(aDate(data.fecha_inicio));
        this.fechaFinSig.set(aDate(data.fecha_fin));
        this.fechaFinManual = false;
        this.cargarHorarios();
        this.cargarHermanos(data.id_programa_version_edicion);
        this.cargarDisposicionHoras(data.id_tipo_programa);
        this.configurarListeners();
        this.cargandoDatos.set(false);
      },
      error: () => {
        this.cargandoDatos.set(false);
        this.snackbar.open('Error al cargar datos del módulo', 'Cerrar', { duration: 4000 });
        this.volverAlCarrusel();
      },
    });
  }

  private cargarHermanos(edicionId: number) {
    this.detalleService.getAll(edicionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (modulos) => this.hermanos.set(modulos),
    });
  }

  private cargarHorarios() {
    const d = this.detalle();
    if (!d) return;
    this.horarioService.getAll(d.id_detalle_programa_modulo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => this.horarios.set(data),
        error: () => this.snackbar.open('Error al cargar horarios', 'Cerrar', { duration: 3000 }),
      });
  }

  private cargarDisposicionHoras(idTipoPrograma: number) {
    this.disposicionHorasService.getAll(idTipoPrograma)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (configs) => this.disposicionActiva.set(configs.find(c => c.estado === 'activo') ?? null),
      });
  }

  private configurarListeners() {
    this.form.get('nuevo_estado')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(estado => {
        if (estado === 'en_curso' && estado !== this.estadoOriginal) {
          this.autoFillFechas();
        }
      });

    this.form.get('fecha_inicio')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((v) => {
        this.fechaInicioSig.set(v);
        this.ajustarFechaFin();
        if (this.estadoOriginal === 'en_curso' && this.fechasChanged
            && this.form.value.nuevo_estado !== 'reprogramado') {
          this.form.patchValue({ nuevo_estado: 'reprogramado' }, { emitEvent: false });
        }
      });

    this.form.get('fecha_fin')?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((v) => {
        this.fechaFinSig.set(v);
        if (this.estadoOriginal === 'en_curso' && this.fechasChanged
            && this.form.value.nuevo_estado !== 'reprogramado') {
          this.form.patchValue({ nuevo_estado: 'reprogramado' }, { emitEvent: false });
        }
      });
  }

  /** Fecha fin mínima necesaria hoy: la mayor entre el piso de días del tipo
      de programa y la fecha en la que el horario ya armado cubre las horas
      académicas del módulo. Si todavía no hay horario cargado (o no
      alcanza nunca), cae al piso de días solamente. */
  private fechaFinMinimaNecesaria(fechaInicio: Date): Date {
    const d = this.detalle();
    const horasRequeridas = d?.modulo.horas_academicas ?? 0;
    const sugerida = this.calcularFechaFinSugerida(
      this.horariosVisibles(), fechaInicio, horasRequeridas, this.diasMinimos(),
    );
    const piso = new Date(fechaInicio);
    piso.setDate(piso.getDate() + this.diasMinimos());
    return sugerida && sugerida > piso ? sugerida : piso;
  }

  private autoFillFechas() {
    const fiControl = this.form.get('fecha_inicio');
    const ffControl = this.form.get('fecha_fin');
    const min = this.minFechaInicio();
    let inicio = new Date();
    if (min && inicio < min) inicio = new Date(min);
    const maxInicio = this.maxFechaInicio();
    if (maxInicio && inicio > maxInicio) inicio = new Date(maxInicio);
    fiControl?.setValue(inicio);
    const fin = this.fechaFinMinimaNecesaria(inicio);
    const maxFin = this.maxFechaFin();
    if (maxFin && fin > maxFin) fin.setTime(maxFin.getTime());
    ffControl?.setValue(fin, { emitEvent: false });
    this.fechaFinSig.set(fin);
    this.fechaFinManual = false;
  }

  private ajustarFechaFin() {
    const fi = this.form.get('fecha_inicio')?.value;
    const ff = this.form.get('fecha_fin')?.value;
    if (!fi || !ff) return;
    const minimoNecesario = this.fechaFinMinimaNecesaria(fi);
    if (ff < minimoNecesario) {
      let nuevoFin = new Date(minimoNecesario);
      const maxFin = this.maxFechaFin();
      if (maxFin && nuevoFin > maxFin) nuevoFin = new Date(maxFin);
      this.form.get('fecha_fin')?.setValue(nuevoFin, { emitEvent: false });
      this.fechaFinSig.set(nuevoFin);
      this.fechaFinManual = false;
    }
  }

  marcarFechaFinManual() {
    this.fechaFinManual = true;
  }

  etiquetaEstado(estado: string): string {
    const map: Record<string, string> = {
      programado: 'Programado', en_curso: 'En Curso',
      reprogramado: 'Reprogramado', finalizado: 'Finalizado',
    };
    return map[estado] || estado;
  }

  diaLabel(dia: string): string {
    const map: Record<string, string> = {
      lunes: 'Lun', martes: 'Mar', miercoles: 'Mié',
      jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb', domingo: 'Dom',
    };
    return map[dia] || dia;
  }

  private buildPatch(): DetalleUpdate {
    const patch: DetalleUpdate = {};
    if (this.estadoChanged) {
      patch.estado = this.form.value.nuevo_estado;
    }
    if (this.fechasChanged) {
      patch.fecha_inicio = this.form.value.fecha_inicio
        ? aFechaString(this.form.value.fecha_inicio) : null;
      patch.fecha_fin = this.form.value.fecha_fin
        ? aFechaString(this.form.value.fecha_fin) : null;
    }
    if (this.modalidadChanged) {
      patch.modalidad = this.form.value.modalidad || null;
    }
    patch.motivo = this.form.value.motivo;
    return patch;
  }

  private flushHorarios(): Observable<unknown> {
    const pending = this.pendingActions();
    if (pending.length === 0) return of(null);

    const observables = pending.map(a => {
      if (a.type === 'crear') return this.horarioService.create(a.data);
      if (a.type === 'actualizar') return this.horarioService.update(a.id, a.data);
      if (a.type === 'eliminar') return this.horarioService.cancelar(a.id);
      if (a.type === 'reactivar') return this.horarioService.update(a.id, { estado: 'activo' });
      return of(null);
    });

    return forkJoin(observables);
  }

  guardar() {
    if (!this.puedeGuardar) return;

    if (this.tieneCambiosDetalle) {
      const dialogRef = this.dialog.open(ConfirmCambiosDialogComponent, {
        width: '480px',
        data: this.buildConfirmData(),
      });
      dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(confirmado => {
        if (!confirmado) return;
        this.ejecutarGuardar();
      });
    } else {
      this.ejecutarGuardar();
    }
  }

  private buildConfirmData(): ConfirmCambiosData {
    const d = this.detalle()!;
    const cambios: CambioResumen[] = [];

    if (this.estadoChanged) {
      cambios.push({
        campo: 'Estado',
        antes: this.etiquetaEstado(this.estadoOriginal),
        despues: this.etiquetaEstado(this.form.value.nuevo_estado),
      });
    }
    if (this.fechasChanged) {
      const fi = this.form.value.fecha_inicio;
      const ff = this.form.value.fecha_fin;
      cambios.push({
        campo: 'Inicio',
        antes: isoAString(this.fechaInicioOriginal),
        despues: fi ? aFechaDisplay(fi) : '—',
      });
      cambios.push({
        campo: 'Fin',
        antes: isoAString(this.fechaFinOriginal),
        despues: ff ? aFechaDisplay(ff) : '—',
      });
    }
    if (this.modalidadChanged) {
      cambios.push({
        campo: 'Modalidad',
        antes: this.modalidadLabel(this.modalidadOriginal),
        despues: this.modalidadLabel(this.form.value.modalidad),
      });
    }

    return {
      modulo: d.modulo.nombre_modulo,
      sigla: d.modulo.sigla,
      programa: d.programa_nombre,
      version: d.programa_version_numero,
      edicion: d.edicion,
      orden: d.orden,
      modalidad: d.modalidad ? d.modalidad.charAt(0).toUpperCase() + d.modalidad.slice(1) : null,
      docente: d.docente ? `${d.docente.nombre} ${d.docente.apellido}` : null,
      cambios,
    };
  }

  private ejecutarGuardar() {
    this.saving.set(true);

    const d = this.detalle();
    if (!d) return;

    // El horario es un patrón semanal sin fecha concreta — el backend exige
    // que el módulo YA tenga fecha_inicio antes de dejar crear una franja
    // nueva (fecha sin horario es válido; horario sin fecha no). Si en este
    // mismo guardado se está fijando fecha_inicio por primera vez Y hay
    // horarios nuevos pendientes, mandamos fecha_inicio sola primero —
    // si no, el POST de horarios llegaría antes de que exista esa fecha.
    const hayHorariosNuevos = this.pendingActions().some(a => a.type === 'crear');
    const fechaInicioForm = this.form.value.fecha_inicio;
    const fechaInicioNueva = fechaInicioForm ? aFechaString(fechaInicioForm) : null;
    const necesitaFechaInicioPrimero = hayHorariosNuevos
      && fechaInicioNueva !== null
      && fechaInicioNueva !== this.fechaInicioOriginal;

    const prepararFechaInicio$: Observable<unknown> = necesitaFechaInicioPrimero
      ? this.detalleService.update(d.id_detalle_programa_modulo, { fecha_inicio: fechaInicioNueva })
      : of(null);

    // Los horarios se guardan ANTES que el resto de las fechas — el backend
    // valida que el horario cubra las horas académicas del módulo leyendo
    // los Horario ya persistidos para este detalle; si se mandaran en
    // paralelo, esa validación podría correr antes de que las franjas
    // nuevas/editadas lleguen a la base de datos.
    prepararFechaInicio$.pipe(
      switchMap(() => this.flushHorarios()),
      switchMap(() => this.debeActualizarDetalle
        ? this.detalleService.update(d.id_detalle_programa_modulo, this.buildPatch())
        : of(null)),
      takeUntilDestroyed(this.destroyRef),
    )
      .subscribe({
        next: () => {
          this.pendingActions.set([]);
          this.saving.set(false);
          this.snackbar.open('Cambios guardados con éxito', 'OK', { duration: 3000 });
          // Siempre vuelve al carrusel (a la tarjeta de este módulo, no a la
          // primera) — antes, si cambiaban fecha/estado, se quedaba
          // recargada en el formulario en vez de volver a mostrar la tarjeta.
          this.volverAlCarrusel();
        },
        error: (err) => this.manejarError(err),
      });
  }

  private manejarError(err: any) {
    this.saving.set(false);
    const detalle = err.error?.detail;
    const mensaje = Array.isArray(detalle)
      ? detalle.map((d: any) => d.msg || JSON.stringify(d)).join(' | ')
      : detalle || 'Error al actualizar';
    this.snackbar.open(mensaje, 'Cerrar', { duration: 8000 });
  }

  agregarHorario() {
    const d = this.detalle();
    if (!d) return;
    const subRef = this.dialog.open(HorarioDialogComponent, {
      width: '760px',
      data: { detalleId: d.id_detalle_programa_modulo } satisfies HorarioDialogData,
    });
    subRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: HorarioCreate[] | undefined) => {
      if (!result || result.length === 0) return;
      for (const h of result) {
        this.pendingActions.update(prev => [...prev, {
          type: 'crear',
          tempId: Date.now() + Math.random(),
          data: h,
        }]);
      }
    });
  }

  /** Encuentra la acción 'crear' todavía pendiente (no guardada) para este
      horario, si la hay — se identifica porque horariosVisibles() le puso
      el tempId como id_horario mientras no se persiste. */
  private pendienteCrearDe(idHorario: number): PendingCreate | undefined {
    return this.pendingActions().find(
      (a): a is PendingCreate => a.type === 'crear' && a.tempId === idHorario
    );
  }

  /** Saca de la cola cualquier acción previa sobre este MISMO horario ya
      persistido (actualizar/eliminar/reactivar) antes de agregar la nueva.
      Sin esto, editar (o eliminar y reactivar) la misma franja más de una
      vez antes de "Guardar cambios" encolaba varias acciones para el mismo
      id que se disparaban en paralelo al guardar — dos PATCH compitiendo
      por el mismo recurso, y el que el servidor procesaba último ganaba,
      sin relación con cuál había hecho la persona al final (bug real:
      "edité la hora dos veces y guardó la primera, no la última"). */
  private reemplazarPendiente(idHorario: number, nueva: PendingAction) {
    this.pendingActions.update(prev => [
      ...prev.filter(a => a.type === 'crear' || a.id !== idHorario),
      nueva,
    ]);
  }

  editarHorario(horario: Horario) {
    const subRef = this.dialog.open(HorarioDialogComponent, {
      width: '760px',
      data: {
        detalleId: horario.id_detalle_programa_modulo,
        horario: {
          id: horario.id_horario,
          dia: horario.dia,
          hora_ini: horario.hora_ini,
          hora_fin: horario.hora_fin,
          aula: horario.aula,
        },
      } satisfies HorarioDialogData,
    });
    subRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: HorarioUpdate | undefined) => {
      if (!result) return;

      const pendienteCrear = this.pendienteCrearDe(horario.id_horario);
      if (pendienteCrear) {
        // Todavía no se guardó esta franja — fundimos la edición en la
        // misma acción 'crear' en vez de mandar un PATCH a un id que el
        // backend todavía no conoce (eso también estaba roto: un
        // id temporal nunca matchea un horario real y el guardado fallaba).
        this.pendingActions.update(prev => prev.map(a => a === pendienteCrear
          ? { ...pendienteCrear, data: { ...pendienteCrear.data, ...result } }
          : a));
        return;
      }

      this.reemplazarPendiente(horario.id_horario, {
        type: 'actualizar',
        id: horario.id_horario,
        data: result,
      });
    });
  }

  eliminarHorario(horario: Horario) {
    const confirmRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: 'Eliminar Horario',
        mensaje: `¿Está seguro de eliminar el horario del ${this.diaLabel(horario.dia)} ${horario.hora_ini}-${horario.hora_fin}?`,
      },
    });
    confirmRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado: boolean) => {
      if (!confirmado) return;

      const pendienteCrear = this.pendienteCrearDe(horario.id_horario);
      if (pendienteCrear) {
        // Nunca se guardó — alcanza con sacarla de la cola, no hay nada que
        // borrar en el backend.
        this.pendingActions.update(prev => prev.filter(a => a !== pendienteCrear));
        return;
      }

      this.reemplazarPendiente(horario.id_horario, { type: 'eliminar', id: horario.id_horario });
    });
  }

  reactivarHorario(horario: Horario) {
    this.reemplazarPendiente(horario.id_horario, { type: 'reactivar', id: horario.id_horario });
  }

  verHistorial() {
    const d = this.detalle();
    if (!d) return;
    const base = this.router.url.replace(/\/gestionar\/\d+/, '/modulos');
    this.router.navigate([`${base}/historial/${d.id_detalle_programa_modulo}`]);
  }

  verNotas() {
    const d = this.detalle();
    if (!d) return;
    this.router.navigate(['/notas', d.id_programa_version_edicion], {
      queryParams: { modulo: d.id_detalle_programa_modulo },
    });
  }

  volverAlCarrusel() {
    this.pendingActions.set([]);
    const base = this.router.url.replace(/\/gestionar\/\d+.*/, '');
    this.navBack.retornar(base || '/programas');
  }
}
