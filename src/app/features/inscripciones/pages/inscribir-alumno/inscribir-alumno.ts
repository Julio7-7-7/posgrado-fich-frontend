import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { Router } from '@angular/router';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';

import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { AlumnoService } from '../../../alumno/services/alumno.service';
import { HistorialDeudaService } from '../../../alumno/services/historial-deuda.service';
import { AlertaHistorialDeudaDialog, AlertaHistorialDeudaResultado } from '../../components/alerta-historial-deuda-dialog/alerta-historial-deuda-dialog';
import { ModalidadAcademicaService } from '../../../alumno/services/modalidad-academica.service';
import { TipoDescuentoService } from '../../../alumno/services/tipo-descuento.service';
import { DetalleProgramaAlumnoService } from '../../../alumno/services/detalle-programa-alumno.service';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { Alumno, AlumnoBuscarResponse } from '../../../alumno/models/alumno.model';
import { ModalidadAcademica } from '../../../alumno/models/modalidad-academica.model';
import { TipoDescuento } from '../../../alumno/models/tipo-descuento.model';
import { Carrera } from '../../../carreras/models/carrera.model';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { nombreCompleto, coincideNombre } from '../../../../core/utils/nombre-utils';
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../../core/utils/identificador-utils';
import { cumpleEdadMinima } from '../../../../core/utils/edad-utils';

const ITEMS_POR_PAGINA = 10;

function normalizar(v: string): string {
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

@Component({
  selector: 'app-inscribir-alumno',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatDatepickerModule, MatDividerModule,
    MatTooltipModule, MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule,
  ],
  templateUrl: './inscribir-alumno.html',
  styleUrl: './inscribir-alumno.css',
})
export class InscribirAlumnoComponent implements OnInit {
  private dialogRef = inject(MatDialogRef<InscribirAlumnoComponent>);
  private data = inject<{ idEdicion: number }>(MAT_DIALOG_DATA);
  private router = inject(Router);
  private alumnoService = inject(AlumnoService);
  private modalidadService = inject(ModalidadAcademicaService);
  private descuentoService = inject(TipoDescuentoService);
  private detalleService = inject(DetalleProgramaAlumnoService);
  private edicionService = inject(EdicionService);
  private inscripcionService = inject(InscripcionEdicionService);
  private carreraService = inject(CarreraService);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private historialDeudaService = inject(HistorialDeudaService);
  private dialog = inject(MatDialog);

  private busqueda$ = new Subject<string>();
  private busquedaSeq = 0;
  private busquedaPersona$ = new Subject<string>();
  private busquedaPersonaSeq = 0;

  readonly ITEMS_POR_PAGINA = ITEMS_POR_PAGINA;

  nombreCompleto = nombreCompleto;

  edicion = signal<ProgramaVersionEdicion | null>(null);
  cargandoEdicion = signal(true);

  currentStep = signal(1);

  allAlumnos = signal<Alumno[]>([]);
  alumnosInscritosIds = signal<Set<number>>(new Set());
  busqueda = signal('');
  cargandoAlumnos = signal(true);
  paginaActual = signal(0);

  alumnoSeleccionado = signal<Alumno | null>(null);
  creandoAlumno = signal(false);
  formAlumno = signal(this.formAlumnoVacio());

  terminoPersona = signal('');
  buscandoPersona = signal(false);
  resultadosPersona = signal<AlumnoBuscarResponse[]>([]);
  personaVinculada = signal<AlumnoBuscarResponse | null>(null);
  private confirmarVinculo = signal(false);

  private formAlumnoVacio() {
    return {
      email: '',
      ci: '',
      nombre: '',
      apellido: '',
      pasaporte: '',
      expedido: '',
      celular: '',
      genero: '',
      fecha_nacimiento: null as Date | null,
      direccion: '',
    };
  }

  readonly expedidos = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TJ', 'BN', 'PD'];

  modalidades = signal<ModalidadAcademica[]>([]);
  tiposDescuento = signal<TipoDescuento[]>([]);
  carreras = signal<Carrera[]>([]);
  selectedModalidad = signal<number | null>(null);
  selectedDescuento = signal<number | null>(null);
  selectedCarrera = signal<number | null>(null);
  numeroRegistro = signal('');
  numeroTituloProvision = signal('');
  justificacionDeuda = signal<string | null>(null);

  inscribiendo = signal(false);
  resultadoInscripcion = signal<any>(null);

  alumnosSorted = computed(() => {
    const all = this.allAlumnos();
    const inscritos = this.alumnosInscritosIds();
    const withStatus = all.map(a => ({
      alumno: a,
      inscrito: inscritos.has(a.id_alumno),
    }));
    withStatus.sort((a, b) => {
      if (a.inscrito !== b.inscrito) return a.inscrito ? 1 : -1;
      const na = a.alumno;
      const nb = b.alumno;
      const cmp = (na.apellido || '').localeCompare(nb.apellido || '', 'es');
      return cmp !== 0 ? cmp : (na.nombre || '').localeCompare(nb.nombre || '', 'es');
    });
    return withStatus;
  });

  alumnosVisibles = computed(() => {
    const qRaw = this.busqueda().trim();
    const q = normalizar(qRaw);
    const sorted = this.alumnosSorted();
    if (qRaw) {
      return sorted.filter(({ alumno: a }) => (
        coincideNombre(a, q) ||
        normalizar(a.ci || '').includes(q) ||
        normalizar(a.correo || '').includes(q)
      ));
    }
    return sorted.filter(item => !item.inscrito);
  });

  totalPaginas = computed(() => Math.max(1, Math.ceil(this.alumnosVisibles().length / ITEMS_POR_PAGINA)));

  alumnosPaginados = computed(() => {
    const start = this.paginaActual() * ITEMS_POR_PAGINA;
    return this.alumnosVisibles().slice(start, start + ITEMS_POR_PAGINA);
  });

  paginasVisibles = computed<(number | null)[]>(() => {
    const total = this.totalPaginas();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i);
    const actual = this.paginaActual();
    const set = new Set<number>([0, total - 1, actual - 1, actual, actual + 1]);
    const sorted = [...set].filter(p => p >= 0 && p < total).sort((a, b) => a - b);
    const res: (number | null)[] = [];
    let prev = -2;
    for (const p of sorted) {
      if (p - prev > 1) res.push(null);
      res.push(p);
      prev = p;
    }
    return res;
  });

  esEnCurso = computed(() => this.edicion()?.estado === 'en_curso');

  descuentosDisponibles = computed(() => {
    const modId = this.selectedModalidad();
    if (!modId) return [];
    return this.tiposDescuento().filter(d =>
      d.modalidades?.some((m: any) => m.id_modalidad_academica === modId)
    );
  });

  modalidadSeleccionada = computed(() => {
    const modId = this.selectedModalidad();
    return this.modalidades().find(m => m.id_modalidad_academica === modId) ?? null;
  });

  esEducacionContinua = computed(() =>
    this.modalidadSeleccionada()?.nombre_modalidad.trim().toLowerCase() === 'educación continua'
  );

  esProfesionales = computed(() =>
    this.modalidadSeleccionada()?.nombre_modalidad.trim().toLowerCase() === 'profesionales'
  );

  pasaPaso2 = computed(() => {
    if (!this.selectedModalidad()) return false;
    if (this.esEducacionContinua() && !this.selectedCarrera()) return false;
    if (this.esEducacionContinua() && !this.numeroRegistro().trim()) return false;
    if (this.esProfesionales() && !this.numeroTituloProvision().trim()) return false;
    return true;
  });

  formAlumnoValido = computed(() => {
    const f = this.formAlumno();
    return f.email.includes('@') && f.ci.length >= 5 && f.nombre.length >= 2 && f.apellido.length >= 2 && !!f.genero
      && cumpleEdadMinima(f.fecha_nacimiento);
  });

  ngOnInit() {
    const idEdicion = this.data?.idEdicion;
    if (!idEdicion) {
      this.dialogRef.close();
      this.router.navigate(['/inscripciones']);
      return;
    }

    this.edicionService.getById(idEdicion).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (edicion) => {
        this.edicion.set(edicion);
        this.cargandoEdicion.set(false);
        this.cargarModalidades();
        this.cargarInscritos();
      },
      error: () => {
        this.dialogRef.close();
        this.snackBar.open('Edición no encontrada', 'Cerrar', { duration: 3000 });
        this.router.navigate(['/inscripciones']);
      },
    });

    this.cargarAlumnos();
    this.cargarCarreras();

    this.busqueda$.pipe(
      takeUntilDestroyed(this.destroyRef),
      debounceTime(300),
      distinctUntilChanged(),
    ).subscribe((valor) => {
      const q = valor.trim();
      if (q.length >= 3 && this.alumnosVisibles().length === 0) {
        this.buscarEnServidor(q);
      } else if (q.length === 0) {
        this.cargarAlumnos();
      }
    });

    this.busquedaPersona$.pipe(
      takeUntilDestroyed(this.destroyRef),
      debounceTime(300),
      distinctUntilChanged(),
    ).subscribe((valor) => {
      const q = valor.trim();
      if (q.length < 3) {
        this.resultadosPersona.set([]);
        return;
      }
      this.buscarPersonaExistente(q);
    });
  }

  onBuscarPersona(valor: string): void {
    this.terminoPersona.set(valor);
    this.busquedaPersona$.next(valor);
  }

  private buscarPersonaExistente(q: string): void {
    const seq = ++this.busquedaPersonaSeq;
    this.buscandoPersona.set(true);
    this.alumnoService.buscarPersona(q).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: resultados => {
        if (seq !== this.busquedaPersonaSeq) return;
        this.resultadosPersona.set(resultados);
        this.buscandoPersona.set(false);
      },
      error: () => {
        if (seq !== this.busquedaPersonaSeq) return;
        this.buscandoPersona.set(false);
      },
    });
  }

  seleccionarPersonaExistente(p: AlumnoBuscarResponse): void {
    this.formAlumno.set({
      email: p.email,
      ci: p.ci || '',
      nombre: p.nombre || '',
      apellido: p.apellido || '',
      pasaporte: p.pasaporte || '',
      expedido: p.expedido || '',
      celular: p.celular || '',
      genero: p.genero || '',
      fecha_nacimiento: p.fecha_nacimiento ? new Date(p.fecha_nacimiento) : null,
      direccion: p.direccion || '',
    });
    this.personaVinculada.set(p);
    this.confirmarVinculo.set(true);
    this.resultadosPersona.set([]);
    this.terminoPersona.set('');
  }

  quitarVinculoPersona(): void {
    this.personaVinculada.set(null);
    this.confirmarVinculo.set(false);
    this.formAlumno.set(this.formAlumnoVacio());
  }

  buscarEnServidor(q: string) {
    const seq = ++this.busquedaSeq;
    this.cargandoAlumnos.set(true);
    this.alumnoService.buscar(q).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (items) => {
        if (seq !== this.busquedaSeq) return;
        this.allAlumnos.set(items);
        this.cargandoAlumnos.set(false);
      },
      error: () => {
        if (seq !== this.busquedaSeq) return;
        this.cargandoAlumnos.set(false);
      },
    });
  }

  cargarCarreras() {
    this.carreraService.getAll(true).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: carreras => this.carreras.set(carreras),
    });
  }

  cargarAlumnos() {
    this.busquedaSeq++;
    this.cargandoAlumnos.set(true);
    this.alumnoService.getAll().pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (items) => {
        this.allAlumnos.set(items);
        this.cargandoAlumnos.set(false);
      },
      error: () => {
        this.cargandoAlumnos.set(false);
      },
    });
  }

  recargarPersonaPorEmail(email: string) {
    this.alumnoService.buscar(email).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (items) => {
        const alumno = items.find(a => a.correo.toLowerCase() === email.toLowerCase()) ?? null;
        this.creandoAlumno.set(false);
        if (alumno) {
          this.seleccionarAlumno(alumno);
        } else {
          this.snackBar.open(
            'Alumno creado, pero no se pudo recargar su perfil. Buscalo en la lista.',
            'Cerrar',
            { duration: 5000 },
          );
        }
      },
      error: () => {
        this.creandoAlumno.set(false);
        this.snackBar.open(
          'Alumno creado, pero no se pudo recargar su perfil. Buscalo en la lista.',
          'Cerrar',
          { duration: 5000 },
        );
      },
    });
  }

  cargarInscritos() {
    const idEd = this.edicion()?.id_programa_version_edicion;
    if (!idEd) return;
    this.inscripcionService.getPorEdicion(idEd, 1, 500).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        const ids = new Set<number>();
        for (const item of res.items) {
          ids.add(item.alumno.id_alumno);
        }
        this.alumnosInscritosIds.set(ids);
      },
    });
  }

  cargarModalidades() {
    const ed = this.edicion();
    if (!ed) return;
    const idTipoPrograma = ed.programa_version?.programa?.id_tipo_programa;
    this.modalidadService.getAll(idTipoPrograma).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: m => this.modalidades.set(m),
      // Sin esto, un 403 (rol sin modalidades_academicas.ver) deja el select
      // de modalidad vacío sin ningún aviso — pasó con Adm Académico
      // (bug real 2026-09-25). Nunca fallar en silencio un catálogo.
      error: () => this.snackBar.open('No se pudieron cargar las modalidades académicas — contactá al administrador (permiso faltante)', 'Cerrar', { duration: 5000 }),
    });

    this.descuentoService.getAll(idTipoPrograma).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: d => this.tiposDescuento.set(d),
      error: () => this.snackBar.open('No se pudieron cargar los tipos de descuento — contactá al administrador (permiso faltante)', 'Cerrar', { duration: 5000 }),
    });
  }

  onBusqueda(valor: string) {
    this.busqueda.set(valor);
    this.paginaActual.set(0);
    this.busqueda$.next(valor);
  }

  irAPagina(p: number) {
    this.paginaActual.set(Math.max(0, Math.min(p, this.totalPaginas() - 1)));
  }

  seleccionarAlumno(alumno: Alumno) {
    this.justificacionDeuda.set(null);
    this.historialDeudaService.consultar(alumno.id_alumno).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (historial) => {
        if (historial.nivel === 'limpio') {
          this.avanzarConAlumno(alumno);
          return;
        }
        this.dialog.open(AlertaHistorialDeudaDialog, {
          width: '480px',
          data: { historial },
        }).afterClosed().subscribe((res: AlertaHistorialDeudaResultado | undefined) => {
          if (!res?.continuar) return;
          this.justificacionDeuda.set(res.justificacion || null);
          this.avanzarConAlumno(alumno);
        });
      },
      // Si la consulta falla, no se bloquea la inscripción por un problema ajeno a la deuda misma.
      error: () => this.avanzarConAlumno(alumno),
    });
  }

  private avanzarConAlumno(alumno: Alumno) {
    this.alumnoSeleccionado.set(alumno);
    this.currentStep.set(2);
    this.selectedModalidad.set(null);
    this.selectedDescuento.set(null);
    this.selectedCarrera.set(null);
    this.numeroRegistro.set(alumno.numero_registro || '');
    this.numeroTituloProvision.set('');
  }

  abrirCrearAlumno() {
    this.creandoAlumno.set(true);
    this.personaVinculada.set(null);
    this.resultadosPersona.set([]);
    this.terminoPersona.set('');
    const q = this.busqueda().trim();
    if (q.length >= 2) {
      const parts = q.split(' ');
      this.formAlumno.set({
        email: '',
        ci: '',
        nombre: parts[0] || '',
        apellido: parts.slice(1).join(' ') || '',
        pasaporte: '',
        expedido: '',
        celular: '',
        genero: '',
        fecha_nacimiento: null,
        direccion: '',
      });
    } else {
      this.formAlumno.set(this.formAlumnoVacio());
    }
  }

  cancelarCrearAlumno() {
    this.creandoAlumno.set(false);
    this.personaVinculada.set(null);
    this.resultadosPersona.set([]);
    this.terminoPersona.set('');
  }

  crearAlumno() {
    if (!this.formAlumnoValido()) return;
    const f = this.formAlumno();
    this.alumnoService.crear({
      correo: f.email,
      ci: f.ci,
      nombre: f.nombre,
      apellido: f.apellido,
      pasaporte: f.pasaporte.trim() || undefined,
      expedido: f.expedido || undefined,
      celular: f.celular || undefined,
      genero: f.genero || undefined,
      fecha_nacimiento: this.fechaNacimientoIso(),
      direccion: f.direccion.trim() || undefined,
      confirmar_vinculo: this.confirmarVinculo(),
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        this.cargarAlumnos();
        this.formAlumno.set(this.formAlumnoVacio());
        this.personaVinculada.set(null);
        this.confirmarVinculo.set(false);
        this.recargarPersonaPorEmail(res.correo);
        this.snackBar.open('Alumno creado correctamente', 'Cerrar', { duration: 4000 });
      },
      error: (err) => {
        const conflicto = err.status === 409 ? err.error?.detail?.persona_existente : null;
        if (conflicto) {
          this.seleccionarPersonaExistente({
            id_usuario: null,
            email: conflicto.correo,
            ci: conflicto.ci,
            pasaporte: null,
            expedido: conflicto.expedido,
            nombre: conflicto.nombre,
            apellido: conflicto.apellido,
            fecha_nacimiento: null,
            genero: conflicto.genero,
            celular: conflicto.celular,
            direccion: null,
            roles: conflicto.roles || [],
            es_alumno: conflicto.es_alumno,
            id_alumno: null,
          });
          this.snackBar.open(
            'Esta persona ya existe en el sistema — revisá los datos y confirmá para agregarle el rol de alumno',
            'Cerrar',
            { duration: 6000 },
          );
          return;
        }
        const mensaje = typeof err.error?.detail === 'string' ? err.error.detail : 'Error al crear alumno';
        this.snackBar.open(mensaje, 'Cerrar', { duration: 4000 });
      },
    });
  }

  fechaNacimientoIso(): string | null {
    const d = this.formAlumno().fecha_nacimiento;
    if (!d) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  volverAPaso1() {
    this.currentStep.set(1);
    this.alumnoSeleccionado.set(null);
    this.selectedModalidad.set(null);
    this.selectedDescuento.set(null);
    this.selectedCarrera.set(null);
    this.numeroRegistro.set('');
    this.numeroTituloProvision.set('');
    this.justificacionDeuda.set(null);
  }

  inscribir() {
    const ed = this.edicion();
    const alumno = this.alumnoSeleccionado();
    if (!ed || !alumno || !this.selectedModalidad()) return;

    const idAlumno = alumno.id_alumno;
    if (!idAlumno) {
      this.snackBar.open('El alumno seleccionado no tiene perfil de estudiante', 'Cerrar', { duration: 3000 });
      return;
    }

    if (this.esEducacionContinua() && !this.selectedCarrera()) {
      this.snackBar.open('Debe seleccionar la carrera de origen', 'Cerrar', { duration: 3000 });
      return;
    }

    this.inscribiendo.set(true);

    const data: any = {
      id_alumno: idAlumno,
      id_programa_version_edicion: ed.id_programa_version_edicion,
      id_modalidad_academica: this.selectedModalidad(),
    };
    if (this.selectedDescuento()) {
      data.id_tipo_descuento = this.selectedDescuento();
    }
    if (this.esEducacionContinua()) {
      data.id_carrera = this.selectedCarrera();
      data.numero_registro = this.numeroRegistro().trim() || null;
    }
    if (this.esProfesionales()) {
      data.numero_registro = this.numeroRegistro().trim() || null;
      data.numero_titulo_provision = this.numeroTituloProvision().trim() || null;
    }
    if (this.justificacionDeuda()) {
      data.justificacion_deuda = this.justificacionDeuda();
    }

    this.detalleService.inscribirAdmin(data).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        this.resultadoInscripcion.set(res);
        this.inscribiendo.set(false);
        this.currentStep.set(4);
        this.cargarInscritos();
        this.snackBar.open('Inscripción registrada exitosamente', 'Cerrar', { duration: 3000 });
      },
      error: (err) => {
        this.inscribiendo.set(false);
        this.snackBar.open(err.error?.detail || 'Error al inscribir', 'Cerrar', { duration: 4000 });
      },
    });
  }

  irAEdition() {
    this.dialogRef.close();
    const ed = this.edicion();
    if (ed) {
      this.router.navigate(['/inscripciones', ed.id_programa_version_edicion]);
    }
  }

  irASolicitudes(): void {
    this.dialogRef.close();
    this.router.navigate(['/solicitudes']);
  }

  cerrar(): void {
    if (this.cargandoEdicion() || this.inscribiendo()) return;
    this.dialogRef.close();
  }

  irANuevaInscripcion() {
    this.currentStep.set(1);
    this.alumnoSeleccionado.set(null);
    this.selectedModalidad.set(null);
    this.selectedDescuento.set(null);
    this.selectedCarrera.set(null);
    this.numeroRegistro.set('');
    this.numeroTituloProvision.set('');
    this.justificacionDeuda.set(null);
    this.resultadoInscripcion.set(null);
    this.formAlumno.set(this.formAlumnoVacio());
    this.personaVinculada.set(null);
    this.onBusqueda('');
    this.cargarInscritos();
  }

  getNombreAlumno(): string {
    const a = this.alumnoSeleccionado();
    if (!a) return '';
    return nombreCompleto(a);
  }

  getCiAlumno(): string {
    const a = this.alumnoSeleccionado();
    if (!a) return '';
    return a.ci || '';
  }

  getIdentificadorAlumno(): string {
    return identificadorAlumno(this.alumnoSeleccionado());
  }

  getEtiquetaIdentificadorAlumno(): string {
    return etiquetaIdentificadorAlumno(this.alumnoSeleccionado());
  }

  getEmailAlumno(): string {
    const a = this.alumnoSeleccionado();
    if (!a) return '';
    return a.correo || '';
  }

  getNombrePrograma(): string {
    return this.edicion()?.programa_version?.programa?.nombre_programa || '';
  }

  getEdicionTexto(): string {
    const ed = this.edicion();
    if (!ed) return '';
    return `Ed. ${ed.edicion} · ${ed.semestre}-${ed.anio}`;
  }

  getPrecioModalidad(): string {
    const ed = this.edicion();
    if (ed?.precio) return `Bs ${ed.precio}`;
    return 'Consultar';
  }
}
