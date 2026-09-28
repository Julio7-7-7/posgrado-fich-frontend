import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { DetalleProgramaAlumnoService } from '../../../alumno/services/detalle-programa-alumno.service';
import { CandidatoReincorporacion } from '../../../alumno/models/solicitud-incorporacion.model';
import { TramiteInfoDialogComponent } from '../../components/tramite-info-dialog/tramite-info-dialog';
import { EdicionContextoComponent } from '../../../../shared/components/edicion-contexto/edicion-contexto';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { extraerMensajeError, extraerSolicitudExistente } from '../../../../core/utils/error-utils';
import { mediaUrl } from '../../../../core/services/media.service';

interface EdicionReincorporacion {
  id_programa_version_edicion: number;
  programa_nombre: string;
  foto: string | null;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  edicion_estado: string;
  disponibles: CandidatoReincorporacion[];
  enTramite: CandidatoReincorporacion[];
}

@Component({
  selector: 'app-candidatos-reincorporacion',
  standalone: true,
  imports: [
    CommonModule, MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule, MatTableModule,
    EdicionContextoComponent,
  ],
  templateUrl: './candidatos-reincorporacion.html',
  styleUrl: './candidatos-reincorporacion.css',
})
export class CandidatosReincorporacionComponent implements OnInit {
  private service = inject(DetalleProgramaAlumnoService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private navBack = inject(NavigationBackService);

  candidatos = signal<CandidatoReincorporacion[]>([]);
  isLoading = signal(true);
  solicitando = signal<number | null>(null);
  idEdicion = signal<number | null>(null);

  columnasTramites = ['numero', 'alumno', 'estado', 'docs'];
  columnasDisponibles = ['numero', 'alumno', 'estado', 'acciones'];

  programasEdicion = computed(() => {
    const map = new Map<number, EdicionReincorporacion>();
    for (const c of this.candidatos()) {
      const key = c.id_programa_version_edicion;
      let g = map.get(key);
      if (!g) {
        g = {
          id_programa_version_edicion: key,
          programa_nombre: c.programa_nombre ?? 'Programa sin nombre',
          foto: c.foto ?? null,
          edicion_numero: c.edicion_numero,
          edicion_anio: c.edicion_anio,
          edicion_semestre: c.edicion_semestre,
          edicion_estado: c.edicion_estado,
          disponibles: [],
          enTramite: [],
        };
        map.set(key, g);
      }
      if (c.id_solicitud_en_curso) {
        g.enTramite.push(c);
      } else {
        g.disponibles.push(c);
      }
    }
    return [...map.values()].sort((a, b) => a.programa_nombre.localeCompare(b.programa_nombre));
  });

  candidatosEdicion = computed(() => {
    const id = this.idEdicion();
    return id == null ? [] : this.candidatos().filter(c => c.id_programa_version_edicion === id);
  });

  enTramite = computed(() => this.candidatosEdicion().filter(c => !!c.id_solicitud_en_curso));
  disponibles = computed(() => this.candidatosEdicion().filter(c => !c.id_solicitud_en_curso));

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        const raw = params.get('idEdicion');
        this.idEdicion.set(raw ? Number(raw) : null);
        this.cargar();
      });
  }

  cargar(): void {
    if (this.candidatos().length === 0) {
      this.isLoading.set(true);
    }
    this.service.getCandidatosReincorporacion().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: items => {
        this.candidatos.set(items);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('Error al cargar candidatos de reincorporación', 'Cerrar', { duration: 4000 });
      },
    });
  }

  seleccionarEdicion(g: EdicionReincorporacion): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/reincorporaciones', g.id_programa_version_edicion]);
  }

  solicitar(c: CandidatoReincorporacion): void {
    const edicionTexto = `Ed. ${c.edicion_numero} — ${c.edicion_semestre}-${c.edicion_anio}`;
    const situacionActual = [
      `Retirado de ${c.programa_nombre || 'este programa'}, ${edicionTexto}.`,
      `Esa edición sigue "${c.edicion_estado}" — todavía se puede continuar ahí.`,
    ];
    const situacionFutura = [
      'Queda como borrador hasta subir todos los documentos requeridos — vos o el propio alumno pueden completarla cuando quieran.',
      'Recién cuando estén todos los documentos, la solicitud pasa a pendiente de aprobación del Director.',
      `Al aprobarse, volverá a quedar inscrito en la misma edición (${edicionTexto}), conservando sus notas y pagos ya registrados.`,
    ];

    const dialogRef = this.dialog.open(TramiteInfoDialogComponent, {
      width: '440px',
      data: {
        tipo: 'reincorporacion',
        alumnoNombre: this.nombreCompleto(c),
        alumnoCi: c.alumno_ci,
        situacionActual,
        situacionFutura,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;
      this.navBack.setReturn(this.router.url);
      this.solicitando.set(c.id_detalle_programa_alumno);
      this.service.inscribirAdmin({
        id_alumno: c.id_alumno,
        id_programa_version_edicion: c.id_programa_version_edicion,
        motivo: 'Reincorporación iniciada desde administración',
      })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.solicitando.set(null);
            this.snackBar.open('Solicitud creada — quedó en borrador, faltan documentos por subir', 'Cerrar', { duration: 5000 });
            this.cargar();
          },
          error: (err) => {
            this.solicitando.set(null);
            const idExistente = extraerSolicitudExistente(err);
            if (idExistente) {
              this.navBack.setReturn(this.router.url);
              this.snackBar.open(extraerMensajeError(err, 'Ya existe una solicitud en curso'), 'Continuar con esa', { duration: 8000 })
                .onAction().subscribe(() => this.router.navigate(['/solicitudes', idExistente, 'revisar']));
            } else {
              this.snackBar.open(extraerMensajeError(err, 'Error al solicitar reincorporación'), 'Cerrar', { duration: 4000 });
            }
          },
        });
    });
  }

  continuar(c: CandidatoReincorporacion): void {
    if (c.id_solicitud_en_curso) {
      this.navBack.setReturn(this.router.url);
      this.router.navigate(['/solicitudes', c.id_solicitud_en_curso, 'revisar']);
    }
  }

  irASolicitudes(): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/solicitudes']);
  }

  nombreCompleto(c: CandidatoReincorporacion): string {
    return [c.alumno_apellido, c.alumno_nombre].filter(Boolean).join(' ') || 'Sin nombre';
  }

  gestionLabel(g: EdicionReincorporacion): string {
    const base = g.edicion_numero ? `Ed. ${g.edicion_numero}` : 'Sin edición';
    return g.edicion_anio ? `${base} — ${g.edicion_anio}` : base;
  }

  getFotoUrl(foto: string | null): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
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

  estadoTramiteLabel(estado: string | null | undefined): string {
    return estado === 'pendiente' ? 'Pendiente de aprobación' : 'Borrador — faltan documentos';
  }
}