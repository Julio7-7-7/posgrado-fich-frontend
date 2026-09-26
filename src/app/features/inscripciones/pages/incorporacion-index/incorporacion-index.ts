import { Component, OnInit, inject, signal, computed, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subject, debounceTime, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { EdicionContextoComponent } from '../../../../shared/components/edicion-contexto/edicion-contexto';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { AlumnoService } from '../../../alumno/services/alumno.service';
import { ModalidadAcademicaService } from '../../../alumno/services/modalidad-academica.service';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { DetalleProgramaAlumnoService } from '../../../alumno/services/detalle-programa-alumno.service';
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { Alumno } from '../../../alumno/models/alumno.model';
import { ModalidadAcademica } from '../../../alumno/models/modalidad-academica.model';
import { Carrera } from '../../../carreras/models/carrera.model';
import { SolicitudConDetalle } from '../../../alumno/models/solicitud-incorporacion.model';
import { nombreCompleto } from '../../../../core/utils/nombre-utils';
import { mediaUrl } from '../../../../core/services/media.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { extraerMensajeError, extraerSolicitudExistente } from '../../../../core/utils/error-utils';
import { TramiteInfoDialogComponent } from '../../components/tramite-info-dialog/tramite-info-dialog';

@Component({
  selector: 'app-incorporacion-index',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule,
    MatIconModule, MatButtonModule, MatTooltipModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatAutocompleteModule, MatProgressSpinnerModule,
    MatSnackBarModule, MatDialogModule, MatTableModule, EdicionContextoComponent,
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
  private inscripcionEdicionService = inject(InscripcionEdicionService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private navBack = inject(NavigationBackService);

  nombreCompleto = nombreCompleto;

  busquedaControl = new FormControl('');
  filteredResultados$: Observable<Alumno[]> = of([]);
  buscando = signal(false);

  ediciones = signal<ProgramaVersionEdicion[]>([]);
  cargandoEdiciones = signal(true);
  edicionSeleccionada = signal<ProgramaVersionEdicion | null>(null);
  cargandoEdicionSeleccionada = signal(false);

  alumnoSeleccionado = signal<Alumno | null>(null);

  modalidades = signal<ModalidadAcademica[]>([]);
  carreras = signal<Carrera[]>([]);
  selectedModalidad = signal<number | null>(null);
  selectedCarrera = signal<number | null>(null);

  enviando = signal(false);

  solicitudesEdicion = signal<SolicitudConDetalle[]>([]);
  cargandoSolicitudesEdicion = signal(false);
  enTramite = computed(() =>
    this.solicitudesEdicion().filter(s => s.estado === 'borrador' || s.estado === 'pendiente')
  );

  ediciosEnCurso = computed(() => this.ediciones().filter(e => e.estado === 'en_curso'));

  columnasTramites = ['numero', 'alumno', 'estado', 'docs', 'fecha'];

  filtroCarrera = signal<number | null>(null);
  filtroAbierto = signal(false);

  tramitesFiltrados = computed(() => {
    const idCarrera = this.filtroCarrera();
    if (idCarrera == null) return this.enTramite();
    return this.enTramite().filter((s) => s.incorporacion?.id_carrera === idCarrera);
  });

  filtroCarreraNombre = computed(() => {
    const idCarrera = this.filtroCarrera();
    if (idCarrera == null) return '';
    return this.carreras().find((c) => c.id_carrera === idCarrera)?.nombre ?? 'esa carrera';
  });

  toggleFiltroCarrera(event: Event): void {
    event.stopPropagation();
    this.filtroAbierto.update((v) => !v);
  }

  setFiltroCarrera(idCarrera: number | null): void {
    this.filtroCarrera.set(idCarrera);
    this.filtroAbierto.set(false);
  }

  @HostListener('document:click')
  cerrarFiltroCarrera(): void {
    this.filtroAbierto.set(false);
  }

  programaNombre(ed: ProgramaVersionEdicion): string {
    return ed.programa_version?.programa?.nombre_programa || 'Programa sin nombre';
  }

  tipoPrograma(ed: ProgramaVersionEdicion): string {
    return ed.programa_version?.programa?.tipo_programa?.nombre || '';
  }

  gestionLabel(ed: ProgramaVersionEdicion): string {
    return ['Ed. ' + ed.edicion, ed.anio].join(' — ') || 'Sin gestión';
  }

  estadoClass(estado: string): string {
    const map: Record<string, string> = {
      programado: 'estado-programado',
      en_curso: 'estado-en_curso',
      reprogramado: 'estado-reprogramado',
    };
    return map[estado] ?? '';
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      programado: 'Programado',
      en_curso: 'En Curso',
      reprogramado: 'Reprogramado',
      finalizado: 'Finalizado',
    };
    return map[estado] ?? estado;
  }

  getFotoUrl(foto: string | null): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }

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

    this.filteredResultados$ = this.busquedaControl.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((valor) => {
        const q = (valor ?? '').trim();
        if (q.length < 2) return of([]);
        this.buscando.set(true);
        return this.alumnoService.buscar(q);
      }),
    );
    this.filteredResultados$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.buscando.set(false));

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const idEdicion = Number(params.get('idEdicion'));
      if (idEdicion) {
        this.cargarEdicionSeleccionada(idEdicion);
      } else {
        this.edicionSeleccionada.set(null);
        this.solicitudesEdicion.set([]);
      }
    });
  }

  private cargarEdicionSeleccionada(idEdicion: number): void {
    this.alumnoSeleccionado.set(null);
    this.selectedModalidad.set(null);
    this.selectedCarrera.set(null);
    this.busquedaControl.setValue('');
    this.cargandoEdicionSeleccionada.set(true);

    this.edicionService.getById(idEdicion).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (ed) => {
        this.edicionSeleccionada.set(ed);
        this.cargandoEdicionSeleccionada.set(false);

        const idTipoPrograma = ed.programa_version?.programa?.id_tipo_programa;
        this.modalidadService.getAll(idTipoPrograma).pipe(
          takeUntilDestroyed(this.destroyRef),
        ).subscribe(m => this.modalidades.set(m));

        this.cargarSolicitudesEdicion(ed);
      },
      error: () => {
        this.cargandoEdicionSeleccionada.set(false);
        this.snackBar.open('Edición no encontrada', 'Cerrar', { duration: 4000 });
        this.router.navigate(['/incorporaciones']);
      },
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
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/incorporaciones', ed.id_programa_version_edicion]);
  }

  cargarSolicitudesEdicion(ed: ProgramaVersionEdicion): void {
    this.cargandoSolicitudesEdicion.set(true);
    this.inscripcionEdicionService.getSolicitudes('incorporacion', undefined, false, ed.id_programa_version_edicion)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.solicitudesEdicion.set(data);
          this.cargandoSolicitudesEdicion.set(false);
        },
        error: () => this.cargandoSolicitudesEdicion.set(false),
      });
  }

  continuarSolicitud(s: SolicitudConDetalle): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/solicitudes', s.id_solicitud, 'revisar']);
  }

  estadoTramiteLabel(estado: string): string {
    return estado === 'pendiente' ? 'Pendiente de aprobación' : 'Borrador — faltan documentos';
  }

  formatFecha(fecha: string): string {
    if (!fecha) return '—';
    return new Date(fecha).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  seleccionarAlumno(a: Alumno): void {
    this.alumnoSeleccionado.set(a);
    this.busquedaControl.setValue(nombreCompleto(a), { emitEvent: false });
  }

  quitarAlumno(): void {
    this.alumnoSeleccionado.set(null);
    this.busquedaControl.setValue('');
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
      'Queda como borrador hasta subir todos los documentos requeridos — vos o el propio alumno pueden completarla cuando quieran.',
      'Recién cuando estén todos los documentos, la solicitud pasa a pendiente de aprobación del Director.',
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
        next: (res) => {
          this.enviando.set(false);
          const idSolicitud = res.id_solicitud;
          const snack = this.snackBar.open('Solicitud creada — quedó en borrador, faltan documentos por subir', 'Ver solicitud', { duration: 6000 });
          if (idSolicitud) {
            snack.onAction().subscribe(() => this.router.navigate(['/solicitudes', idSolicitud, 'revisar']));
          }
          this.quitarAlumno();
          this.selectedModalidad.set(null);
          this.selectedCarrera.set(null);
          if (ed) this.cargarSolicitudesEdicion(ed);
        },
        error: (err) => {
          this.enviando.set(false);
          const idExistente = extraerSolicitudExistente(err);
          if (idExistente) {
            this.snackBar.open(extraerMensajeError(err, 'Ya existe una solicitud en curso'), 'Continuar con esa', { duration: 8000 })
              .onAction().subscribe(() => this.router.navigate(['/solicitudes', idExistente, 'revisar']));
          } else {
            this.snackBar.open(extraerMensajeError(err, 'Error al solicitar incorporación'), 'Cerrar', { duration: 4000 });
          }
        },
      });
    });
  }

  irASolicitudes(): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/solicitudes']);
  }
}
