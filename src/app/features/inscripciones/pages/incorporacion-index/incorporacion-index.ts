import { Component, OnInit, inject, signal, computed, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { EdicionContextoComponent } from '../../../../shared/components/edicion-contexto/edicion-contexto';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { Carrera } from '../../../carreras/models/carrera.model';
import { SolicitudConDetalle } from '../../../alumno/models/solicitud-incorporacion.model';
import { coincideNombre } from '../../../../core/utils/nombre-utils';
import { mediaUrl } from '../../../../core/services/media.service';
import { fotoEdicion } from '../../../../core/utils/foto-utils';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { EmpezarIncorporacionDialogComponent } from '../../components/empezar-incorporacion-dialog/empezar-incorporacion-dialog';

@Component({
  selector: 'app-incorporacion-index',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatTooltipModule, MatFormFieldModule,
    MatInputModule, MatProgressSpinnerModule,
    MatSnackBarModule, MatDialogModule, MatTableModule, EdicionContextoComponent,
  ],
  templateUrl: './incorporacion-index.html',
  styleUrl: './incorporacion-index.css',
})
export class IncorporacionIndexComponent implements OnInit {
  private edicionService = inject(EdicionService);
  private carreraService = inject(CarreraService);
  private inscripcionEdicionService = inject(InscripcionEdicionService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private navBack = inject(NavigationBackService);

  ediciones = signal<ProgramaVersionEdicion[]>([]);
  cargandoEdiciones = signal(true);
  edicionSeleccionada = signal<ProgramaVersionEdicion | null>(null);
  cargandoEdicionSeleccionada = signal(false);

  carreras = signal<Carrera[]>([]);

  solicitudesEdicion = signal<SolicitudConDetalle[]>([]);
  cargandoSolicitudesEdicion = signal(false);
  enTramite = computed(() =>
    this.solicitudesEdicion().filter(s => s.estado === 'borrador' || s.estado === 'pendiente')
  );

  ediciosEnCurso = computed(() => this.ediciones().filter(e => e.estado === 'en_curso'));

  columnasTramites = ['numero', 'alumno', 'estado', 'docs', 'fecha'];

  filtroCarrera = signal<number | null>(null);
  filtroAbierto = signal(false);
  busquedaTramite = signal('');

  tramitesFiltrados = computed(() => {
    const idCarrera = this.filtroCarrera();
    const q = this.busquedaTramite().trim().toLowerCase();
    let lista = this.enTramite();
    if (idCarrera != null) {
      lista = lista.filter((s) => s.incorporacion?.id_carrera === idCarrera);
    }
    if (q) {
      lista = lista.filter((s) =>
        coincideNombre({ nombre: s.alumno_nombre, apellido: s.alumno_apellido }, q) ||
        (s.alumno_ci ?? '').toLowerCase().includes(q)
      );
    }
    return lista;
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

  fotoEdicion = fotoEdicion;

  getFotoUrl(foto: string | null): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }

  ngOnInit(): void {
    this.cargarEdiciones();
    this.cargarCarreras();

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
    this.busquedaTramite.set('');
    this.filtroCarrera.set(null);
    this.filtroAbierto.set(false);
    this.cargandoEdicionSeleccionada.set(true);

    this.edicionService.getById(idEdicion).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (ed) => {
        this.edicionSeleccionada.set(ed);
        this.cargandoEdicionSeleccionada.set(false);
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

  empezarIncorporacion(): void {
    const ed = this.edicionSeleccionada();
    if (!ed) return;

    const dialogRef = this.dialog.open(EmpezarIncorporacionDialogComponent, {
      data: ed,
      width: '640px',
      maxWidth: '95vw',
      autoFocus: false,
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) this.cargarSolicitudesEdicion(ed);
    });
  }

  mensajeVacio(): string {
    const idCarrera = this.filtroCarrera();
    const q = this.busquedaTramite().trim().toLowerCase();
    const conBusqueda = q.length > 0;
    const conCarrera = idCarrera != null;
    if (conBusqueda && conCarrera) {
      return `No hay trámites de ${this.filtroCarreraNombre()} que coincidan con “${q}” en esta edición.`;
    }
    if (conCarrera) {
      return `No hay trámites de ${this.filtroCarreraNombre()} en esta edición.`;
    }
    if (conBusqueda) {
      return `No hay trámites que coincidan con “${q}” en esta edición.`;
    }
    return 'No hay trámites en esta edición.';
  }

  limpiarBusqueda(): void {
    this.busquedaTramite.set('');
  }

  limpiarFiltros(): void {
    this.filtroCarrera.set(null);
    this.busquedaTramite.set('');
  }

  irASolicitudes(): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/solicitudes']);
  }
}