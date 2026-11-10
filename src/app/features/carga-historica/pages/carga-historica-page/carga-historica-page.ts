import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, forkJoin, debounceTime, distinctUntilChanged } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialogModule } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';

import { EdicionService } from '../../../edicion/services/edicion.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { DetalleService } from '../../../detalle-programa-modulo/services/detalle.service';
import { DetalleProgramaModulo } from '../../../detalle-programa-modulo/models/detalle.model';
import { DocenteService } from '../../../docente/services/docente.service';
import { Docente } from '../../../docente/models/docente.model';
import { ModalidadService } from '../../../modalidad/services/modalidad.service';
import { ModalidadAcademicaResponse } from '../../../modalidad/models/modalidad.model';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { Carrera } from '../../../carreras/models/carrera.model';
import { NotaService } from '../../../notas/services/nota.service';
import { AlumnoNotas, NotaResponse } from '../../../notas/models/nota.model';
import { ContratacionService } from '../../../contratacion/services/contratacion.service';
import { ContratacionDocente } from '../../../contratacion/models/contratacion.model';
import { CargaHistoricaService } from '../../services/carga-historica.service';
import { EstadoInscripcionHistorico } from '../../models/carga-historica.model';
import { AlumnoService } from '../../../alumno/services/alumno.service';
import { Alumno } from '../../../alumno/models/alumno.model';
import { nombreCompleto, inicialesNombre } from '../../../../core/utils/nombre-utils';
import { aFechaString, aDate } from '../../../../core/utils/date-utils';

@Component({
  selector: 'app-carga-historica-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatInputModule,
    MatSelectModule,
    MatDividerModule,
    MatDialogModule,
    MatDatepickerModule,
  ],
  templateUrl: './carga-historica-page.html',
  styleUrl: './carga-historica-page.css',
})
export class CargaHistoricaPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private edicionService = inject(EdicionService);
  private detalleService = inject(DetalleService);
  private docenteService = inject(DocenteService);
  private modalidadService = inject(ModalidadService);
  private carreraService = inject(CarreraService);
  private notaService = inject(NotaService);
  private contratacionService = inject(ContratacionService);
  private cargaService = inject(CargaHistoricaService);
  private alumnoService = inject(AlumnoService);

  nombreCompleto = nombreCompleto;
  inicialesNombre = inicialesNombre;

  cargando = signal(true);
  edicion = signal<ProgramaVersionEdicion | null>(null);
  modulos = signal<DetalleProgramaModulo[]>([]);
  docentes = signal<Docente[]>([]);
  modalidades = signal<ModalidadAcademicaResponse[]>([]);
  carreras = signal<Carrera[]>([]);
  alumnos = signal<AlumnoNotas[]>([]);

  expandido = signal<number | null>(null);
  nuevoVisible = signal(false);

  guardandoDocente = signal<number | null>(null);
  guardandoNota = signal<number | null>(null);
  guardandoPago = signal<number | null>(null);
  creandoAlumno = signal(false);

  busquedaAlumno = signal('');
  resultadosAlumnos = signal<Alumno[]>([]);
  buscandoAlumnos = signal(false);
  alumnoVinculado = signal<Alumno | null>(null);
  private busquedaAlumno$ = new Subject<string>();

  docenteSeleccion = signal<Record<number, number | null>>({});
  montoDocente = signal<Record<number, number | null>>({});
  notaValor = signal<Record<number, number | null>>({});
  fechaNota = signal<string>(aFechaString(new Date()) ?? '');
  pagoMonto = signal<Record<number | string, number | null>>({});
  pagoFecha = signal<Record<number | string, string>>({});

  nuevoForm = this.fb.group({
    ci: ['', [Validators.minLength(5)]],
    pasaporte: [''],
    nombre: ['', Validators.required],
    apellido: ['', Validators.required],
    correo: ['', [Validators.required, Validators.email]],
    celular: [''],
    fecha_nacimiento: [null as string | null],
    genero: [null as 'masculino' | 'femenino' | null],
    numero_registro: [''],
    numero_titulo_provision: [''],
    id_modalidad_academica: [null as number | null, Validators.required],
    id_carrera: [null as number | null],
    estado: ['inscrito' as EstadoInscripcionHistorico, Validators.required],
    fecha_inscripcion: [null as string | Date | null],
  });

  soloNumeros(event: KeyboardEvent) {
    const char = event.key;
    if (char.length === 1 && !/^[0-9]$/.test(char)) {
      event.preventDefault();
    }
  }

  esEducacionContinua(): boolean {
    const modId = this.nuevoForm.value.id_modalidad_academica;
    if (modId == null) return false;
    const m = this.modalidades().find(x => x.id_modalidad_academica === modId);
    return m?.nombre_modalidad.trim().toLowerCase() === 'educación continua';
  }

  esProfesionales(): boolean {
    const modId = this.nuevoForm.value.id_modalidad_academica;
    if (modId == null) return false;
    const m = this.modalidades().find(x => x.id_modalidad_academica === modId);
    return m?.nombre_modalidad.trim().toLowerCase() === 'profesionales';
  }

  formAlumnoValido(): boolean {
    const f = this.nuevoForm.value;
    if ((f.correo || '').trim() === '' || !f.correo?.includes('@')) return false;
    if ((f.nombre || '').trim().length < 2 || (f.apellido || '').trim().length < 2) return false;
    if (f.id_modalidad_academica == null) return false;
    if (this.esEducacionContinua()) {
      if (f.id_carrera == null) return false;
      if ((f.numero_registro || '').trim() === '') return false;
    }
    return true;
  }

  get idEdicion(): number {
    return Number(this.route.snapshot.paramMap.get('edicionId'));
  }

  get nombrePrograma(): string {
    const ed = this.edicion();
    return ed?.programa_version?.programa?.nombre_programa ?? 'Programa';
  }

  get gestion(): string {
    const ed = this.edicion();
    return ed ? (ed.gestion || `E${ed.edicion}`) : '';
  }

  paso1Done = computed(() =>
    this.modulos().length > 0 && this.modulos().every(m => m.estado === 'finalizado'),
  );

  paso2Done = computed(() => {
    const mods = this.modulos();
    if (mods.length === 0) return false;
    return mods.every(m => this.contratacionActiva(m));
  });

  paso3Done = computed(() => {
    const als = this.alumnos();
    return als.length > 0 && als.every(a => this.alumnoCompleto(a));
  });

  paso1Pct = computed(() => {
    const mods = this.modulos();
    if (mods.length === 0) return 0;
    return Math.round((mods.filter(m => m.estado === 'finalizado').length / mods.length) * 100);
  });

  paso2Pct = computed(() => {
    const mods = this.modulos();
    if (mods.length === 0) return 0;
    const ok = mods.filter(m => this.contratacionActiva(m)).length;
    return Math.round((ok / mods.length) * 100);
  });

  paso3Pct = computed(() => {
    const als = this.alumnos();
    if (als.length === 0) return 0;
    return Math.round((als.filter(a => this.alumnoCompleto(a)).length / als.length) * 100);
  });

  ngOnInit(): void {
    if (!this.idEdicion) {
      this.router.navigate(['/programas']);
      return;
    }
    this.cargarTodo();

    this.busquedaAlumno$.pipe(
      takeUntilDestroyed(this.destroyRef),
      debounceTime(300),
      distinctUntilChanged(),
    ).subscribe((valor) => {
      const q = valor.trim();
      if (q.length < 3) {
        this.resultadosAlumnos.set([]);
        this.buscandoAlumnos.set(false);
        return;
      }
      this.buscandoAlumnos.set(true);
      this.alumnoService.getAll(q).pipe(
        takeUntilDestroyed(this.destroyRef),
      ).subscribe({
        next: (res) => {
          this.resultadosAlumnos.set(res);
          this.buscandoAlumnos.set(false);
        },
        error: () => {
          this.resultadosAlumnos.set([]);
          this.buscandoAlumnos.set(false);
        },
      });
    });
  }

  onBuscarAlumno(valor: string): void {
    this.busquedaAlumno.set(valor);
    this.busquedaAlumno$.next(valor);
  }

  alumnoYaCargado(p: Alumno): boolean {
    const idAl = p.id_alumno;
    if (idAl == null) return false;
    return this.alumnos().some(a => a.alumno?.id_alumno === idAl);
  }

  vincularAlumnoExistente(p: Alumno): void {
    this.nuevoForm.patchValue({
      ci: p.ci || '',
      pasaporte: p.pasaporte || '',
      nombre: p.nombre || '',
      apellido: p.apellido || '',
      correo: (p.correo || '').toLowerCase(),
      celular: p.celular || '',
      fecha_nacimiento: p.fecha_nacimiento ? (aDate(p.fecha_nacimiento) as unknown as string) : null,
      genero: (p.genero as 'masculino' | 'femenino') || null,
      numero_registro: p.numero_registro || '',
    });
    this.alumnoVinculado.set(p);
    this.nuevoVisible.set(true);
    this.busquedaAlumno.set('');
    this.resultadosAlumnos.set([]);
    this.snackbar.open('Alumno existente: completá modalidad y fecha, luego Cargar estudiante', 'OK', { duration: 4000 });
  }

  private cargarTodo(): void {
    this.cargando.set(true);
    forkJoin({
      edicion: this.edicionService.getById(this.idEdicion),
      modulos: this.detalleService.getAll(this.idEdicion),
      docentes: this.docenteService.getAll('activo'),
      modalidades: this.modalidadService.getAll(),
      carreras: this.carreraService.getAll(true),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.edicion.set(res.edicion);
          this.modulos.set(res.modulos);
          this.docentes.set(res.docentes);
          this.modalidades.set(res.modalidades.filter(m => m.estado === 'activo'));
          this.carreras.set(res.carreras);
          this.cargarAlumnos();
        },
        error: () => {
          this.cargando.set(false);
          this.snackbar.open('Error al cargar los datos de la edición', 'Cerrar', { duration: 5000 });
        },
      });
  }

  cargarAlumnos(): void {
    this.notaService.getNotasPorEdicion(this.idEdicion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.alumnos.set(res.alumnos);
          this.cargando.set(false);
        },
        error: () => {
          this.cargando.set(false);
          this.snackbar.open('Error al cargar los estudiantes', 'Cerrar', { duration: 5000 });
        },
      });
  }

  scrollToSeccion(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  volverAEdicion(): void {
    this.router.navigate(['/programas']);
  }

  nombreAlumno(a: AlumnoNotas): string {
    const al = a.alumno;
    return al ? nombreCompleto({ nombre: al.nombre, apellido: al.apellido }) : '—';
  }

  contratacionActiva(dpm: DetalleProgramaModulo): boolean {
    return !!dpm.contratacion && dpm.contratacion.estado !== 'truncado';
  }

  private aplicarContratacionLocal(idDpm: number, contratacion: ContratacionDocente): void {
    this.modulos.update(mods => mods.map(m =>
      m.id_detalle_programa_modulo === idDpm
        ? {
            ...m,
            contratacion,
            docente: { id_docente: contratacion.docente.id_docente, nombre: contratacion.docente.nombre, apellido: contratacion.docente.apellido },
          }
        : m
    ));
  }

  cambiarDocente(dpm: DetalleProgramaModulo): void {
    const c = dpm.contratacion;
    if (!c || dpm.contratacion!.estado === 'truncado') return;
    this.guardandoDocente.set(dpm.id_detalle_programa_modulo);
    this.contratacionService.truncar(c.id_contratacion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (contratacion) => {
          this.docenteSeleccion.update(s => {
            const n = { ...s };
            delete n[dpm.id_detalle_programa_modulo];
            return n;
          });
          this.montoDocente.update(s => {
            const n = { ...s };
            delete n[dpm.id_detalle_programa_modulo];
            return n;
          });
          this.aplicarContratacionLocal(dpm.id_detalle_programa_modulo, contratacion);
          this.guardandoDocente.set(null);
          this.snackbar.open('Contratación anulada: asigná el docente correcto', 'OK', { duration: 3000 });
        },
        error: (err) => {
          this.guardandoDocente.set(null);
          this.snackbar.open(err.error?.detail || 'Error al cambiar el docente', 'Cerrar', { duration: 6000 });
        },
      });
  }

  seleccionarDocente(idDpm: number, idDocente: number | null): void {
    this.docenteSeleccion.update(s => ({ ...s, [idDpm]: idDocente }));
  }

  setMontoDocente(idDpm: number, monto: number | null): void {
    this.montoDocente.update(s => ({ ...s, [idDpm]: monto }));
  }

  asignarDocente(dpm: DetalleProgramaModulo): void {
    const idDocente = this.docenteSeleccion()[dpm.id_detalle_programa_modulo];
    if (!idDocente) {
      this.snackbar.open('Seleccioná un docente para asignar', 'OK', { duration: 3000 });
      return;
    }
    this.guardandoDocente.set(dpm.id_detalle_programa_modulo);
    this.contratacionService.create({
      id_docente: idDocente,
      id_detalle_modulo: dpm.id_detalle_programa_modulo,
      monto: this.montoDocente()[dpm.id_detalle_programa_modulo] ?? null,
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (contratacion) => {
          this.aplicarContratacionLocal(dpm.id_detalle_programa_modulo, contratacion);
          this.guardandoDocente.set(null);
          this.snackbar.open(`Docente asignado al módulo ${dpm.orden}`, 'OK', { duration: 3000 });
        },
        error: (err) => {
          // Antes de asumir que falló: puede que el POST sí haya comitiado en el
          // backend y la respuesta se haya perdido en el camino (corte de red,
          // reinicio del server). Se revisa en silencio si el módulo ya quedó
          // asignado antes de mostrar el error.
          this.detalleService.getAll(this.idEdicion)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: mods => {
                this.modulos.set(mods);
                this.guardandoDocente.set(null);
                const actualizado = mods.find(m => m.id_detalle_programa_modulo === dpm.id_detalle_programa_modulo);
                if (actualizado && this.contratacionActiva(actualizado)) {
                  this.snackbar.open(`Docente asignado al módulo ${dpm.orden}`, 'OK', { duration: 3000 });
                } else {
                  this.snackbar.open(err.error?.detail || 'Error al asignar docente', 'Cerrar', { duration: 6000 });
                }
              },
              error: () => {
                this.guardandoDocente.set(null);
                this.snackbar.open(err.error?.detail || 'Error al asignar docente', 'Cerrar', { duration: 6000 });
              },
            });
        },
      });
  }

  docenteDe(dpm: DetalleProgramaModulo): string {
    const c = dpm.contratacion;
    if (c) return nombreCompleto({ nombre: c.docente.nombre, apellido: c.docente.apellido });
    if (dpm.docente) return nombreCompleto({ nombre: dpm.docente.nombre, apellido: dpm.docente.apellido });
    return '';
  }

  notasDelAlumno(a: AlumnoNotas): Record<number, { id: number | null; nota: number | null }> {
    const map: Record<number, { id: number | null; nota: number | null }> = {};
    for (const dpm of this.modulos()) {
      const n = a.notas.find(x => x.id_detalle_programa_modulo === dpm.id_detalle_programa_modulo);
      map[dpm.id_detalle_programa_modulo] = { id: n ? n.id_nota : null, nota: n ? n.nota : null };
    }
    return map;
  }

  setNotaValor(idDpm: number, v: number | null): void {
    if (v !== null && (v < 0 || v > 100)) return;
    this.notaValor.update(s => ({ ...s, [idDpm]: v }));
  }

  guardarNota(a: AlumnoNotas, dpm: DetalleProgramaModulo): void {
    const valor = this.notaValor()[dpm.id_detalle_programa_modulo];
    if (valor == null) {
      this.snackbar.open('Ingresá la nota antes de guardar', 'OK', { duration: 3000 });
      return;
    }
    const existente = a.notas.find(x => x.id_detalle_programa_modulo === dpm.id_detalle_programa_modulo);
    this.guardandoNota.set(dpm.id_detalle_programa_modulo);
    const peticion = existente
      ? this.notaService.update(existente.id_nota, { nota: valor, fecha: this.fechaNota() })
      : this.notaService.create({
          id_detalle_programa_alumno: a.id_detalle_programa_alumno,
          id_detalle_programa_modulo: dpm.id_detalle_programa_modulo,
          nota: valor,
          fecha: this.fechaNota(),
        });
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (nota) => {
        this.guardandoNota.set(null);
        this.snackbar.open(`Nota guardada en módulo ${dpm.orden}`, 'OK', { duration: 2500 });
        this.aplicarNotaLocal(a.id_detalle_programa_alumno, nota);
      },
      error: (err) => {
        this.guardandoNota.set(null);
        this.snackbar.open(err.error?.detail || 'Error al guardar la nota', 'Cerrar', { duration: 6000 });
      },
    });
  }

  private aplicarNotaLocal(idDpa: number, nota: NotaResponse): void {
    this.alumnos.update(als => als.map(a => {
      if (a.id_detalle_programa_alumno !== idDpa) return a;
      const yaExiste = a.notas.some(n => n.id_detalle_programa_modulo === nota.id_detalle_programa_modulo);
      const notas = yaExiste
        ? a.notas.map(n => n.id_detalle_programa_modulo === nota.id_detalle_programa_modulo ? nota : n)
        : [...a.notas, nota];
      return { ...a, notas };
    }));
  }

  setPagoMonto(clave: string | number, v: number | null): void {
    this.pagoMonto.update(s => ({ ...s, [clave]: v }));
  }

  setPagoFecha(clave: string | number, v: string): void {
    this.pagoFecha.update(s => ({ ...s, [clave]: v }));
  }

  toDate(iso: string | null): Date | null {
    return aDate(iso);
  }

  fechaToIso(d: Date | null): string {
    return aFechaString(d) ?? '';
  }

  claveModulo(idDpm: number): string {
    return String(idDpm);
  }

  cuotaSugerida(dpm: DetalleProgramaModulo): number | null {
    const precio = this.edicion()?.precio;
    const n = this.modulos().length;
    if (!precio || n === 0) return null;
    return Math.round((precio / n) * 100) / 100;
  }

  /** Mismo fallback que se muestra en el input de monto (matrícula o cuota
   * sugerida del módulo). El signal pagoMonto() solo se llena cuando el
   * usuario efectivamente edita el campo — si acepta sin tocarlo, sin este
   * fallback se leería null aunque en pantalla ya se vea un monto. */
  private montoSugerido(clave: string): number | null {
    if (clave === 'matricula') return this.edicion()?.matricula ?? null;
    const idDpm = Number(clave);
    const dpm = this.modulos().find(m => m.id_detalle_programa_modulo === idDpm);
    return dpm ? this.cuotaSugerida(dpm) : null;
  }

  pagoCuotasModulo(a: AlumnoNotas): boolean {
    const pm = a.pagos_modulos;
    if (!pm) return true;
    return this.modulos().every(m => pm[m.id_detalle_programa_modulo]);
  }

  alumnoCompleto(a: AlumnoNotas): boolean {
    const mods = this.modulos();
    if (mods.length === 0) return false;
    const conNotas = mods.every(m => a.notas.some(n => n.id_detalle_programa_modulo === m.id_detalle_programa_modulo));
    const conPagos = this.pagoCuotasModulo(a) && (a.saldo_pendiente ?? 0) <= 0;
    return conNotas && conPagos;
  }

  notaDe(a: AlumnoNotas, dpm: DetalleProgramaModulo): { id: number | null; nota: number | null } {
    const n = a.notas.find(x => x.id_detalle_programa_modulo === dpm.id_detalle_programa_modulo);
    return { id: n ? n.id_nota : null, nota: n ? n.nota : null };
  }

  registrarPago(a: AlumnoNotas, clave: string): void {
    const monto = this.pagoMonto()[clave] ?? this.montoSugerido(clave);
    const fecha = this.pagoFecha()[clave];
    if (monto == null || monto <= 0) {
      this.snackbar.open('Ingresá un monto mayor a 0', 'OK', { duration: 3000 });
      return;
    }
    if (!fecha) {
      this.snackbar.open('Ingresá la fecha del pago', 'OK', { duration: 3000 });
      return;
    }
    this.guardandoPago.set(a.id_detalle_programa_alumno);
    this.cargaService.registrarPagoHistorico(a.id_detalle_programa_alumno, {
      monto_total: monto,
      fecha_pago: fecha,
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.guardandoPago.set(null);
          this.snackbar.open('Pago registrado', 'OK', { duration: 2500 });
          this.pagoMonto.update(s => ({ ...s, [clave]: null }));
          this.cargarAlumnos();
        },
        error: (err) => {
          this.guardandoPago.set(null);
          this.snackbar.open(err.error?.detail || 'Error al registrar el pago', 'Cerrar', { duration: 6000 });
        },
      });
  }

  toggleNuevo(): void {
    this.nuevoVisible.set(!this.nuevoVisible());
    if (this.nuevoVisible()) {
      if (!this.nuevoForm.value.fecha_inscripcion) {
        const inicio = this.fechaInicioEdicion();
        this.nuevoForm.patchValue({ fecha_inscripcion: inicio });
        this.fechaNota.set(this.fechaToIso(inicio ?? new Date()));
      }
    } else {
      this.alumnoVinculado.set(null);
    }
  }

  fechaInicioEdicion(): Date | null {
    return aDate(this.edicion()?.fecha_inicio ?? null);
  }

  autoSlashFecha(target: HTMLInputElement): void {
    const s = target.value.replace(/\D/g, '').slice(0, 8);
    let out: string = s;
    if (s.length > 4) out = `${s.slice(0, 2)}/${s.slice(2, 4)}/${s.slice(4)}`;
    else if (s.length > 2) out = `${s.slice(0, 2)}/${s.slice(2)}`;
    if (out !== target.value) target.value = out;
  }

  fechaAIso(valor: unknown): string | null {
    if (valor == null || valor === '') return null;
    if (typeof valor === 'string') {
      const m = valor.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    return aFechaString(valor instanceof Date ? valor : this.toDate(typeof valor === 'string' ? valor : String(valor ?? '')));
  }

  crearEstudiante(): void {
    if (!this.formAlumnoValido()) {
      this.snackbar.open(
        this.esEducacionContinua()
          ? 'Educación Continua requiere carrera de origen y número de registro'
          : 'Completá los campos obligatorios del estudiante',
        'OK',
        { duration: 3500 },
      );
      return;
    }
    const v = this.nuevoForm.value;
    this.creandoAlumno.set(true);
    this.cargaService.inscribirHistorico({
      id_programa_version_edicion: this.idEdicion,
      id_modalidad_academica: v.id_modalidad_academica!,
      id_carrera: this.esEducacionContinua() ? v.id_carrera ?? null : null,
      numero_titulo_provision: this.esProfesionales() ? v.numero_titulo_provision?.trim() || null : null,
      fecha_inscripcion: this.fechaAIso(v.fecha_inscripcion),
      estado: v.estado ?? 'inscrito',
      alumno: {
        ci: v.ci?.trim() || null,
        pasaporte: v.pasaporte?.trim() || null,
        numero_registro: this.esEducacionContinua() ? v.numero_registro?.trim() || null : null,
        nombre: (v.nombre || '').trim(),
        apellido: (v.apellido || '').trim(),
        correo: (v.correo || '').trim().toLowerCase(),
        celular: v.celular?.trim() || null,
        fecha_nacimiento: v.fecha_nacimiento ? aFechaString(v.fecha_nacimiento as unknown as Date) : null,
        genero: v.genero || null,
      },
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: any) => {
          this.creandoAlumno.set(false);
          this.nuevoVisible.set(false);
          this.alumnoVinculado.set(null);
          this.busquedaAlumno.set('');
          this.nuevoForm.reset({ fecha_inscripcion: null, genero: null });
          if (res?.id_detalle_programa_alumno) {
            this.expandido.set(res.id_detalle_programa_alumno);
          }
          this.snackbar.open('Estudiante cargado', 'OK', { duration: 3000 });
          this.cargarAlumnos();
        },
        error: (err: any) => {
          this.creandoAlumno.set(false);
          this.snackbar.open(err.error?.detail || 'Error al cargar el estudiante', 'Cerrar', { duration: 6000 });
        },
      });
  }

  toggleExpandir(idDpa: number): void {
    this.expandido.set(this.expandido() === idDpa ? null : idDpa);
  }

  fmtBs(n: number | null | undefined): string {
    if (n == null) return '—';
    return `${n.toLocaleString('es-BO')} Bs`;
  }
}