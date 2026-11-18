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
import { CandidatoMigracion } from '../../../alumno/models/solicitud-incorporacion.model';
import { TramiteInfoDialogComponent } from '../../components/tramite-info-dialog/tramite-info-dialog';
import { EdicionContextoComponent } from '../../../../shared/components/edicion-contexto/edicion-contexto';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { extraerMensajeError, extraerSolicitudExistente } from '../../../../core/utils/error-utils';
import { mediaUrl } from '../../../../core/services/media.service';
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../../core/utils/identificador-utils';

interface EdicionMigracion {
  id_programa_version_edicion: number;
  programa_nombre: string;
  foto: string | null;
  edicion_numero: number | null;
  edicion_anio: number | null;
  edicion_semestre: number | null;
  edicion_estado: string;
  disponibles: CandidatoMigracion[];
  enTramite: CandidatoMigracion[];
}

@Component({
  selector: 'app-candidatos-migracion',
  standalone: true,
  imports: [
    CommonModule, MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule, MatTableModule,
    EdicionContextoComponent,
  ],
  templateUrl: './candidatos-migracion.html',
  styleUrl: './candidatos-migracion.css',
})
export class CandidatosMigracionComponent implements OnInit {
  private service = inject(DetalleProgramaAlumnoService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private navBack = inject(NavigationBackService);

  candidatos = signal<CandidatoMigracion[]>([]);
  isLoading = signal(true);
  solicitando = signal<number | null>(null);
  idEdicion = signal<number | null>(null);

  columnasTramites = ['numero', 'alumno', 'estado', 'docs'];
  columnasDisponibles = ['numero', 'alumno', 'estado', 'acciones'];

  programasEdicion = computed(() => {
    const map = new Map<number, EdicionMigracion>();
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
    this.service.getCandidatosMigracion().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: items => {
        this.candidatos.set(items);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('Error al cargar candidatos de migración', 'Cerrar', { duration: 4000 });
      },
    });
  }

  seleccionarEdicion(g: EdicionMigracion): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/migraciones', g.id_programa_version_edicion]);
  }

  solicitar(c: CandidatoMigracion): void {
    const edicionTexto = c.edicion_numero
      ? `Ed. ${c.edicion_numero} — ${c.edicion_semestre}-${c.edicion_anio}`
      : 'una edición anterior';
    const estadoTexto = c.dpa_estado === 'retirado' ? 'retirado de' : `en estado "${c.dpa_estado}" en`;
    const situacionActual = [
      `Actualmente ${estadoTexto} ${c.programa_nombre || 'este programa'}, ${edicionTexto}.`,
    ];
    if (c.notas.length > 0) {
      situacionActual.push(`Tiene ${c.notas.length} nota(s) registrada(s) en esa edición (ver detalle abajo).`);
    } else {
      situacionActual.push('No tiene notas registradas en esa edición.');
    }

    const situacionFutura = [
      'Queda como borrador hasta subir todos los documentos requeridos — vos o el propio alumno pueden completarla cuando quieran.',
      'Recién cuando estén todos los documentos, la solicitud pasa a pendiente de aprobación del Director, que elegirá la edición destino vigente del mismo programa.',
      'Al aprobarse, se creará una nueva inscripción y se copiarán automáticamente las notas de los módulos que coincidan con la edición destino.',
    ];

    const dialogRef = this.dialog.open(TramiteInfoDialogComponent, {
      width: '440px',
      data: {
        tipo: 'migracion',
        alumnoNombre: this.nombreCompleto(c),
        alumnoCi: c.alumno_ci,
        situacionActual,
        situacionFutura,
        notas: c.notas,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;
      this.navBack.setReturn(this.router.url);
      this.solicitando.set(c.id_alumno);
      this.service.inscribirAdmin({ id_alumno: c.id_alumno, motivo: 'Migración iniciada desde administración' })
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
              this.snackBar.open(extraerMensajeError(err, 'Error al solicitar migración'), 'Cerrar', { duration: 4000 });
            }
          },
        });
    });
  }

  continuar(c: CandidatoMigracion): void {
    if (c.id_solicitud_en_curso) {
      this.navBack.setReturn(this.router.url);
      this.router.navigate(['/solicitudes', c.id_solicitud_en_curso, 'revisar']);
    }
  }

  irASolicitudes(): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/solicitudes']);
  }

  nombreCompleto(c: CandidatoMigracion): string {
    return [c.alumno_apellido, c.alumno_nombre].filter(Boolean).join(' ') || 'Sin nombre';
  }

  identificador(c: CandidatoMigracion): string {
    return identificadorAlumno({ numero_registro: c.alumno_numero_registro, ci: c.alumno_ci });
  }

  etiquetaIdentificador(c: CandidatoMigracion): string {
    return etiquetaIdentificadorAlumno({ numero_registro: c.alumno_numero_registro, ci: c.alumno_ci });
  }

  gestionLabel(g: EdicionMigracion): string {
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