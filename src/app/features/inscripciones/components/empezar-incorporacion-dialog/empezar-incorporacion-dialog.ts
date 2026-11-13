import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';
import { AlumnoService } from '../../../alumno/services/alumno.service';
import { AlumnoAdminFormComponent } from '../../../alumnos-admin/pages/alumno-admin-form/alumno-admin-form';
import { ModalidadAcademicaService } from '../../../alumno/services/modalidad-academica.service';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { DetalleProgramaAlumnoService } from '../../../alumno/services/detalle-programa-alumno.service';
import { HistorialDeudaService } from '../../../alumno/services/historial-deuda.service';
import { AlertaHistorialDeudaDialog, AlertaHistorialDeudaResultado } from '../alerta-historial-deuda-dialog/alerta-historial-deuda-dialog';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { Alumno } from '../../../alumno/models/alumno.model';
import { ModalidadAcademica } from '../../../alumno/models/modalidad-academica.model';
import { Carrera } from '../../../carreras/models/carrera.model';
import { inicialesNombre, nombreCompleto } from '../../../../core/utils/nombre-utils';
import { extraerMensajeError, extraerSolicitudExistente } from '../../../../core/utils/error-utils';

@Component({
  selector: 'app-empezar-incorporacion-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatAutocompleteModule,
    MatDialogModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  templateUrl: './empezar-incorporacion-dialog.html',
  styleUrl: './empezar-incorporacion-dialog.css',
})
export class EmpezarIncorporacionDialogComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogRef = inject<MatDialogRef<EmpezarIncorporacionDialogComponent>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  private readonly data: ProgramaVersionEdicion = inject(MAT_DIALOG_DATA);
  private readonly alumnoService = inject(AlumnoService);
  private readonly modalidadService = inject(ModalidadAcademicaService);
  private readonly carreraService = inject(CarreraService);
  private readonly detalleProgramaAlumnoService = inject(DetalleProgramaAlumnoService);
  private readonly historialDeudaService = inject(HistorialDeudaService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  readonly busquedaControl = new FormControl('');

  readonly subtitulo = computed(() => {
    const nombre = this.data.programa_version?.programa?.nombre_programa ?? 'Programa';
    return `${nombre} · Ed. ${this.data.edicion} — ${this.data.semestre}-${this.data.anio}`;
  });

  readonly buscando = signal(false);
  readonly resultados = signal<Alumno[]>([]);
  readonly alumnoSeleccionado = signal<Alumno | null>(null);
  readonly modalidades = signal<ModalidadAcademica[]>([]);
  readonly modalidadSeleccionada = signal<number | null>(null);
  readonly carreras = signal<Carrera[]>([]);
  readonly selectedCarrera = signal<number | null>(null);
  readonly enviando = signal(false);
  readonly cargando = signal(true);
  readonly justificacionDeuda = signal<string | null>(null);

  readonly esEducacionContinua = computed(() => {
    const id = this.modalidadSeleccionada();
    if (id == null) return false;
    const modalidad = this.modalidades().find((m) => m.id_modalidad_academica === id);
    return modalidad?.nombre_modalidad.trim().toLowerCase() === 'educación continua';
  });

  readonly puedeEnviar = computed(
    () =>
      !!this.alumnoSeleccionado() &&
      !!this.modalidadSeleccionada() &&
      (!this.esEducacionContinua() || !!this.selectedCarrera()),
  );

  ngOnInit(): void {
    const idTipoPrograma = this.data.programa_version?.programa?.id_tipo_programa;

    this.busquedaControl.valueChanges
      .pipe(
        startWith(''),
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((q) => {
          const term = (q ?? '').trim();
          if (term.length < 2) {
            this.resultados.set([]);
            return of([] as Alumno[]);
          }
          this.buscando.set(true);
          return this.alumnoService.buscar(term).pipe(
            catchError(() => {
              this.resultados.set([]);
              return of([] as Alumno[]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((res) => {
        this.buscando.set(false);
        this.resultados.set(res);
      });

    this.modalidadService
      .getAll(idTipoPrograma)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ms) => {
          this.modalidades.set(ms);
          this.cargando.set(false);
        },
        error: () => {
          this.cargando.set(false);
          this.snackBar.open('No se pudieron cargar las modalidades', 'Cerrar', { duration: 4000 });
        },
      });

    this.carreraService
      .getAll(true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cs) => this.carreras.set(cs),
        error: () => this.snackBar.open('No se pudieron cargar las carreras', 'Cerrar', { duration: 4000 }),
      });
  }

  displayAlumno(alumno: Alumno | null): string {
    return alumno ? nombreCompleto(alumno) : '';
  }

  seleccionarAlumno(alumno: Alumno): void {
    this.justificacionDeuda.set(null);
    this.busquedaControl.setValue('');
    this.resultados.set([]);
    this.historialDeudaService.consultar(alumno.id_alumno).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (historial) => {
        if (historial.nivel === 'limpio') {
          this.alumnoSeleccionado.set(alumno);
          return;
        }
        this.dialog.open(AlertaHistorialDeudaDialog, {
          width: '480px',
          data: { historial },
        }).afterClosed().subscribe((res: AlertaHistorialDeudaResultado | undefined) => {
          if (!res?.continuar) return;
          this.justificacionDeuda.set(res.justificacion || null);
          this.alumnoSeleccionado.set(alumno);
        });
      },
      // Si la consulta falla, no se bloquea el flujo por un problema ajeno a la deuda misma.
      error: () => this.alumnoSeleccionado.set(alumno),
    });
  }

  abrirCrearAlumno(): void {
    this.dialog
      .open(AlumnoAdminFormComponent, { width: '820px', maxWidth: '95vw', data: null })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((creado) => {
        if (creado) this.seleccionarAlumno(creado as Alumno);
      });
  }

  quitarAlumno(): void {
    this.alumnoSeleccionado.set(null);
    this.justificacionDeuda.set(null);
    this.busquedaControl.setValue('');
    this.resultados.set([]);
  }

  limpiarBusqueda(): void {
    this.busquedaControl.setValue('');
    this.resultados.set([]);
  }

  iniciales(alumno: Alumno | null): string {
    return alumno ? inicialesNombre(alumno) : '';
  }

  nombreChip(alumno: Alumno | null): string {
    return alumno ? nombreCompleto(alumno) : '';
  }

  cerrar(): void {
    if (!this.enviando()) this.dialogRef.close(false);
  }

  enviar(): void {
    const alumno = this.alumnoSeleccionado();
    const ed = this.data;
    if (!alumno || !ed || this.enviando()) return;
    this.enviando.set(true);

    this.detalleProgramaAlumnoService
      .inscribirAdmin({
        id_alumno: alumno.id_alumno,
        id_programa_version_edicion: ed.id_programa_version_edicion,
        id_modalidad_academica: this.modalidadSeleccionada(),
        id_carrera: this.esEducacionContinua() ? this.selectedCarrera() : null,
        motivo: 'Incorporación iniciada desde administración',
        justificacion_deuda: this.justificacionDeuda(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.enviando.set(false);
          const idSolicitud = res.id_solicitud;
          this.snackBar
            .open('Solicitud creada — quedó en borrador, faltan documentos por subir', 'Ver solicitud', {
              duration: 6000,
            })
            .onAction()
            .subscribe(() => this.router.navigate(['/solicitudes', idSolicitud, 'revisar']));
          this.alumnoSeleccionado.set(null);
          this.modalidadSeleccionada.set(null);
          this.selectedCarrera.set(null);
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.enviando.set(false);
          const idExistente = extraerSolicitudExistente(err);
          if (idExistente != null) {
            this.snackBar
              .open(extraerMensajeError(err, 'Ya existe una solicitud en curso'), 'Continuar con esa', {
                duration: 8000,
              })
              .onAction()
              .subscribe(() => this.router.navigate(['/solicitudes', idExistente, 'revisar']));
          } else {
            this.snackBar.open(extraerMensajeError(err, 'Error al solicitar incorporación'), 'Cerrar', {
              duration: 4000,
            });
          }
        },
      });
  }
}