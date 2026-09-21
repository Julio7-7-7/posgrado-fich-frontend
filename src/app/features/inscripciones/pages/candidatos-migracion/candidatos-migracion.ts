import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { DetalleProgramaAlumnoService } from '../../../alumno/services/detalle-programa-alumno.service';
import { CandidatoMigracion } from '../../../alumno/models/solicitud-incorporacion.model';
import { TramiteInfoDialogComponent } from '../../components/tramite-info-dialog/tramite-info-dialog';
import { extraerMensajeError, extraerSolicitudExistente } from '../../../../core/utils/error-utils';

@Component({
  selector: 'app-candidatos-migracion',
  standalone: true,
  imports: [
    CommonModule, MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule,
  ],
  templateUrl: './candidatos-migracion.html',
  styleUrl: './candidatos-migracion.css',
})
export class CandidatosMigracionComponent implements OnInit {
  private service = inject(DetalleProgramaAlumnoService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);

  candidatos = signal<CandidatoMigracion[]>([]);
  isLoading = signal(true);
  solicitando = signal<number | null>(null);

  disponibles = computed(() => this.candidatos().filter(c => !c.id_solicitud_en_curso));
  enTramite = computed(() => this.candidatos().filter(c => !!c.id_solicitud_en_curso));

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.isLoading.set(true);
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
      data: {
        tipo: 'migracion',
        alumnoNombre: `${c.alumno_nombre} ${c.alumno_apellido}`,
        alumnoCi: c.alumno_ci,
        situacionActual,
        situacionFutura,
        notas: c.notas,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;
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
      this.router.navigate(['/solicitudes', c.id_solicitud_en_curso, 'revisar']);
    }
  }

  irASolicitudes(): void {
    this.router.navigate(['/solicitudes']);
  }

  iniciales(c: CandidatoMigracion): string {
    const n = c.alumno_nombre || '?';
    const a = c.alumno_apellido || '';
    return ((n[0] || '?') + (a[0] || '')).toUpperCase();
  }

  estadoTramiteLabel(estado: string | null | undefined): string {
    return estado === 'pendiente' ? 'Pendiente de aprobación' : 'Borrador — faltan documentos';
  }
}
