import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { AlumnoService } from '../../../alumno/services/alumno.service';
import { ModalidadAcademicaService } from '../../../alumno/services/modalidad-academica.service';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { DetalleProgramaAlumnoService } from '../../../alumno/services/detalle-programa-alumno.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { Alumno } from '../../../alumno/models/alumno.model';
import { ModalidadAcademica } from '../../../alumno/models/modalidad-academica.model';
import { Carrera } from '../../../carreras/models/carrera.model';
import { nombreCompleto } from '../../../../core/utils/nombre-utils';
import { TramiteInfoDialogComponent } from '../../components/tramite-info-dialog/tramite-info-dialog';

@Component({
  selector: 'app-incorporacion-index',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatTooltipModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule,
  ],
  templateUrl: './incorporacion-index.html',
  styleUrl: './incorporacion-index.css',
})
export class IncorporacionIndexComponent implements OnInit {
  private edicionService = inject(EdicionService);
  private alumnoService = inject(AlumnoService);
  private modalidadService = inject(ModalidadAcademicaService);
  private carreraService = inject(CarreraService);
  private detalleService = inject(DetalleProgramaAlumnoService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);

  nombreCompleto = nombreCompleto;

  private busqueda$ = new Subject<string>();
  private busquedaSeq = 0;

  ediciones = signal<ProgramaVersionEdicion[]>([]);
  cargandoEdiciones = signal(true);
  edicionSeleccionada = signal<ProgramaVersionEdicion | null>(null);

  busqueda = signal('');
  resultados = signal<Alumno[]>([]);
  buscando = signal(false);
  alumnoSeleccionado = signal<Alumno | null>(null);

  modalidades = signal<ModalidadAcademica[]>([]);
  carreras = signal<Carrera[]>([]);
  selectedModalidad = signal<number | null>(null);
  selectedCarrera = signal<number | null>(null);

  enviando = signal(false);

  ediciosEnCurso = computed(() => this.ediciones().filter(e => e.estado === 'en_curso'));

  modalidadSeleccionada = computed(() => {
    const modId = this.selectedModalidad();
    return this.modalidades().find(m => m.id_modalidad_academica === modId) ?? null;
  });

  esEducacionContinua = computed(() =>
    this.modalidadSeleccionada()?.nombre_modalidad.trim().toLowerCase() === 'educación continua'
  );

  puedeEnviar = computed(() => {
    if (!this.alumnoSeleccionado() || !this.selectedModalidad()) return false;
    if (this.esEducacionContinua() && !this.selectedCarrera()) return false;
    return true;
  });

  ngOnInit(): void {
    this.cargarEdiciones();
    this.cargarCarreras();

    this.busqueda$.pipe(
      takeUntilDestroyed(this.destroyRef),
      debounceTime(300),
      distinctUntilChanged(),
    ).subscribe((valor) => {
      const q = valor.trim();
      if (q.length < 2) {
        this.resultados.set([]);
        return;
      }
      this.buscar(q);
    });
  }

  cargarEdiciones(): void {
    this.cargandoEdiciones.set(true);
    this.edicionService.getAll(undefined, true).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (items) => {
        this.ediciones.set(items);
        this.cargandoEdiciones.set(false);
      },
      error: () => this.cargandoEdiciones.set(false),
    });
  }

  cargarCarreras(): void {
    this.carreraService.getAll(true).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(carreras => this.carreras.set(carreras));
  }

  seleccionarEdicion(ed: ProgramaVersionEdicion): void {
    this.edicionSeleccionada.set(ed);
    this.alumnoSeleccionado.set(null);
    this.selectedModalidad.set(null);
    this.selectedCarrera.set(null);
    this.busqueda.set('');
    this.resultados.set([]);

    const idTipoPrograma = ed.programa_version?.programa?.id_tipo_programa;
    this.modalidadService.getAll(idTipoPrograma).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(m => this.modalidades.set(m));
  }

  volverAEdiciones(): void {
    this.edicionSeleccionada.set(null);
  }

  onBusqueda(valor: string): void {
    this.busqueda.set(valor);
    this.busqueda$.next(valor);
  }

  private buscar(q: string): void {
    const seq = ++this.busquedaSeq;
    this.buscando.set(true);
    this.alumnoService.buscar(q).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (items) => {
        if (seq !== this.busquedaSeq) return;
        this.resultados.set(items);
        this.buscando.set(false);
      },
      error: () => {
        if (seq !== this.busquedaSeq) return;
        this.buscando.set(false);
      },
    });
  }

  seleccionarAlumno(a: Alumno): void {
    this.alumnoSeleccionado.set(a);
    this.resultados.set([]);
    this.busqueda.set(nombreCompleto(a));
  }

  quitarAlumno(): void {
    this.alumnoSeleccionado.set(null);
    this.busqueda.set('');
  }

  enviar(): void {
    const ed = this.edicionSeleccionada();
    const alumno = this.alumnoSeleccionado();
    if (!ed || !alumno || !this.puedeEnviar()) return;

    const edicionTexto = `Ed. ${ed.edicion} — ${ed.semestre}-${ed.anio}`;
    const situacionActual = [
      `No tiene historial previo en ${ed.programa_version?.programa?.nombre_programa || 'este programa'}.`,
    ];
    const situacionFutura = [
      'Quedará una solicitud de incorporación pendiente de aprobación del Director.',
      `Al aprobarse, quedará inscrito como postulante en ${edicionTexto}.`,
    ];

    const dialogRef = this.dialog.open(TramiteInfoDialogComponent, {
      data: {
        tipo: 'incorporacion',
        alumnoNombre: nombreCompleto(alumno),
        alumnoCi: alumno.ci,
        situacionActual,
        situacionFutura,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;
      this.enviando.set(true);
      this.detalleService.inscribirAdmin({
        id_alumno: alumno.id_alumno,
        id_programa_version_edicion: ed.id_programa_version_edicion,
        id_modalidad_academica: this.selectedModalidad(),
        id_carrera: this.esEducacionContinua() ? this.selectedCarrera() : null,
        motivo: 'Incorporación iniciada desde administración',
      }).pipe(
        takeUntilDestroyed(this.destroyRef),
      ).subscribe({
        next: () => {
          this.enviando.set(false);
          this.snackBar.open('Solicitud de incorporación creada — pendiente de aprobación del Director', 'Cerrar', { duration: 5000 });
          this.volverAEdiciones();
        },
        error: (err) => {
          this.enviando.set(false);
          this.snackBar.open(err.error?.detail || 'Error al solicitar incorporación', 'Cerrar', { duration: 4000 });
        },
      });
    });
  }

  irASolicitudes(): void {
    this.router.navigate(['/solicitudes']);
  }
}
