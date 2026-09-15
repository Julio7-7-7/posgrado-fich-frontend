import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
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
import { PersonaService } from '../../../persona/services/persona.service';
import { ModalidadAcademicaService } from '../../../alumno/services/modalidad-academica.service';
import { TipoDescuentoService } from '../../../alumno/services/tipo-descuento.service';
import { DetalleProgramaAlumnoService } from '../../../alumno/services/detalle-programa-alumno.service';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { Persona } from '../../../persona/models/persona.model';
import { ModalidadAcademica } from '../../../alumno/models/modalidad-academica.model';
import { TipoDescuento } from '../../../alumno/models/tipo-descuento.model';
import { Carrera } from '../../../carreras/models/carrera.model';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { nombreCompleto, coincideNombre } from '../../../../core/utils/nombre-utils';

const ITEMS_POR_PAGINA = 10;

function normalizar(v: string): string {
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

@Component({
  selector: 'app-inscribir-alumno',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatDatepickerModule, MatDividerModule,
    MatTooltipModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  templateUrl: './inscribir-alumno.html',
  styleUrl: './inscribir-alumno.css',
})
export class InscribirAlumnoComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private personaService = inject(PersonaService);
  private modalidadService = inject(ModalidadAcademicaService);
  private descuentoService = inject(TipoDescuentoService);
  private detalleService = inject(DetalleProgramaAlumnoService);
  private edicionService = inject(EdicionService);
  private inscripcionService = inject(InscripcionEdicionService);
  private carreraService = inject(CarreraService);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  private busqueda$ = new Subject<string>();
  private busquedaSeq = 0;

  readonly ITEMS_POR_PAGINA = ITEMS_POR_PAGINA;

  nombreCompleto = nombreCompleto;

  edicion = signal<ProgramaVersionEdicion | null>(null);
  cargandoEdicion = signal(true);

  currentStep = signal(1);

  allAlumnos = signal<Persona[]>([]);
  alumnosInscritosIds = signal<Set<number>>(new Set());
  busqueda = signal('');
  cargandoAlumnos = signal(true);
  paginaActual = signal(0);

  alumnoSeleccionado = signal<Persona | null>(null);
  creandoAlumno = signal(false);
  formAlumno = signal(this.formAlumnoVacio());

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

  readonly expedidos = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TRJ', 'BN', 'PD'];

  modalidades = signal<ModalidadAcademica[]>([]);
  tiposDescuento = signal<TipoDescuento[]>([]);
  carreras = signal<Carrera[]>([]);
  selectedModalidad = signal<number | null>(null);
  selectedDescuento = signal<number | null>(null);
  selectedCarrera = signal<number | null>(null);
  numeroRegistro = signal('');
  numeroTituloProvision = signal('');

  inscribiendo = signal(false);
  resultadoInscripcion = signal<any>(null);

  alumnosSorted = computed(() => {
    const all = this.allAlumnos();
    const inscritos = this.alumnosInscritosIds();
    const withStatus = all.map(p => ({
      persona: p,
      inscrito: p.alumno?.id_alumno != null && inscritos.has(p.alumno.id_alumno),
    }));
    withStatus.sort((a, b) => {
      if (a.inscrito !== b.inscrito) return a.inscrito ? 1 : -1;
      const na = a.persona.alumno;
      const nb = b.persona.alumno;
      const cmp = (na?.apellido || '').localeCompare(nb?.apellido || '', 'es');
      return cmp !== 0 ? cmp : (na?.nombre || '').localeCompare(nb?.nombre || '', 'es');
    });
    return withStatus;
  });

  alumnosVisibles = computed(() => {
    const qRaw = this.busqueda().trim();
    const q = normalizar(qRaw);
    const sorted = this.alumnosSorted();
    if (qRaw) {
      return sorted.filter(({ persona: p }) => {
        const a = p.alumno;
        if (!a) return false;
        return (
          coincideNombre(a, q) ||
          normalizar(a.ci || '').includes(q) ||
          normalizar(p.email).includes(q)
        );
      });
    }
    return sorted.filter(item => !item.inscrito);
  });

  totalPaginas = computed(() => Math.max(1, Math.ceil(this.alumnosVisibles().length / ITEMS_POR_PAGINA)));

  alumnosPaginados = computed(() => {
    const start = this.paginaActual() * ITEMS_POR_PAGINA;
    return this.alumnosVisibles().slice(start, start + ITEMS_POR_PAGINA);
  });

  paginasArr = computed(() => Array.from({ length: this.totalPaginas() }, (_, i) => i));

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
    return f.email.includes('@') && f.ci.length >= 5 && f.nombre.length >= 2 && f.apellido.length >= 2;
  });

  ngOnInit() {
    const idEdicion = Number(this.route.snapshot.paramMap.get('idEdicion'));
    if (!idEdicion) {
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
  }

  buscarEnServidor(q: string) {
    const seq = ++this.busquedaSeq;
    this.cargandoAlumnos.set(true);
    this.personaService.getAll(q, 'alumno', 1, 100).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        if (seq !== this.busquedaSeq) return;
        this.allAlumnos.set(res.items);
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
    this.personaService.getAll(undefined, 'alumno', 1, 100).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        this.allAlumnos.set(res.items);
        this.cargandoAlumnos.set(false);
      },
      error: () => {
        this.cargandoAlumnos.set(false);
      },
    });
  }

  recargarPersonaPorEmail(email: string) {
    this.personaService.getAll(email, 'alumno', 1, 1).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        const persona = res.items.find(p => p.email.toLowerCase() === email.toLowerCase()) ?? null;
        this.creandoAlumno.set(false);
        if (persona) {
          this.seleccionarAlumno(persona);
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
    ).subscribe(m => this.modalidades.set(m));

    this.descuentoService.getAll(idTipoPrograma).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(d => this.tiposDescuento.set(d));
  }

  onBusqueda(valor: string) {
    this.busqueda.set(valor);
    this.paginaActual.set(0);
    this.busqueda$.next(valor);
  }

  irAPagina(p: number) {
    this.paginaActual.set(Math.max(0, Math.min(p, this.totalPaginas() - 1)));
  }

  seleccionarAlumno(persona: Persona) {
    this.alumnoSeleccionado.set(persona);
    this.currentStep.set(2);
    this.selectedModalidad.set(null);
    this.selectedDescuento.set(null);
    this.selectedCarrera.set(null);
    this.numeroRegistro.set(persona.alumno?.numero_registro || '');
    this.numeroTituloProvision.set('');
  }

  abrirCrearAlumno() {
    this.creandoAlumno.set(true);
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
  }

  crearAlumno() {
    if (!this.formAlumnoValido()) return;
    const f = this.formAlumno();
    this.detalleService.crearConUsuario({
      email: f.email,
      ci: f.ci,
      nombre: f.nombre,
      apellido: f.apellido,
      pasaporte: f.pasaporte.trim() || undefined,
      expedido: f.expedido || undefined,
      celular: f.celular || undefined,
      genero: f.genero || undefined,
      fecha_nacimiento: this.fechaNacimientoIso(),
      direccion: f.direccion.trim() || undefined,
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (res) => {
        this.cargarAlumnos();
        this.formAlumno.set(this.formAlumnoVacio());
        this.recargarPersonaPorEmail(res.email);
        this.snackBar.open(
          `Alumno creado. Password inicial: ${res.password_inicial}`,
          'Cerrar',
          { duration: 8000 },
        );
      },
      error: (err) => {
        this.snackBar.open(err.error?.detail || 'Error al crear alumno', 'Cerrar', { duration: 4000 });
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
  }

  inscribir() {
    const ed = this.edicion();
    const alumno = this.alumnoSeleccionado();
    if (!ed || !alumno || !this.selectedModalidad()) return;

    const idAlumno = alumno.alumno?.id_alumno;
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
    const ed = this.edicion();
    if (ed) {
      this.router.navigate(['/inscripciones', ed.id_programa_version_edicion]);
    }
  }

  irANuevaInscripcion() {
    this.currentStep.set(1);
    this.alumnoSeleccionado.set(null);
    this.selectedModalidad.set(null);
    this.selectedDescuento.set(null);
    this.selectedCarrera.set(null);
    this.numeroRegistro.set('');
    this.numeroTituloProvision.set('');
    this.resultadoInscripcion.set(null);
    this.formAlumno.set(this.formAlumnoVacio());
    this.onBusqueda('');
    this.cargarInscritos();
  }

  getNombreAlumno(): string {
    const a = this.alumnoSeleccionado();
    if (!a) return '';
    if (a.alumno) return nombreCompleto(a.alumno);
    if (a.docente) return nombreCompleto(a.docente);
    if (a.administrativo) return nombreCompleto(a.administrativo);
    return a.email || '';
  }

  getCiAlumno(): string {
    const a = this.alumnoSeleccionado();
    if (!a) return '';
    return a.alumno?.ci || a.docente?.ci || a.administrativo?.ci || '';
  }

  getEmailAlumno(): string {
    const a = this.alumnoSeleccionado();
    if (!a) return '';
    return a.email || '';
  }

  getNombrePrograma(): string {
    return this.edicion()?.programa_version?.programa?.nombre_programa || '';
  }

  getEdicionTexto(): string {
    const ed = this.edicion();
    if (!ed) return '';
    return `Ed. ${ed.edicion} · ${ed.anio} · Sem. ${ed.semestre}`;
  }

  getPrecioModalidad(): string {
    const ed = this.edicion();
    if (ed?.precio) return `Bs ${ed.precio}`;
    return 'Consultar';
  }
}
