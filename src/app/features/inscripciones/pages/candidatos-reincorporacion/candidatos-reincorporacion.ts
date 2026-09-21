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
import { CandidatoReincorporacion } from '../../../alumno/models/solicitud-incorporacion.model';
import { TramiteInfoDialogComponent } from '../../components/tramite-info-dialog/tramite-info-dialog';
import { extraerMensajeError, extraerSolicitudExistente } from '../../../../core/utils/error-utils';

@Component({
  selector: 'app-candidatos-reincorporacion',
  standalone: true,
  imports: [
    CommonModule, MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule,
  ],
  templateUrl: './candidatos-reincorporacion.html',
  styleUrl: './candidatos-reincorporacion.css',
})
export class CandidatosReincorporacionComponent implements OnInit {
  private service = inject(DetalleProgramaAlumnoService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);

  candidatos = signal<CandidatoReincorporacion[]>([]);
  isLoading = signal(true);
  solicitando = signal<number | null>(null);

  disponibles = computed(() => this.candidatos().filter(c => !c.id_solicitud_en_curso));
  enTramite = computed(() => this.candidatos().filter(c => !!c.id_solicitud_en_curso));

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.isLoading.set(true);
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
      data: {
        tipo: 'reincorporacion',
        alumnoNombre: `${c.alumno_nombre} ${c.alumno_apellido}`,
        alumnoCi: c.alumno_ci,
        situacionActual,
        situacionFutura,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;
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
      this.router.navigate(['/solicitudes', c.id_solicitud_en_curso, 'revisar']);
    }
  }

  irASolicitudes(): void {
    this.router.navigate(['/solicitudes']);
  }

  iniciales(c: CandidatoReincorporacion): string {
    const n = c.alumno_nombre || '?';
    const a = c.alumno_apellido || '';
    return ((n[0] || '?') + (a[0] || '')).toUpperCase();
  }

  estadoTramiteLabel(estado: string | null | undefined): string {
    return estado === 'pendiente' ? 'Pendiente de aprobación' : 'Borrador — faltan documentos';
  }
}
