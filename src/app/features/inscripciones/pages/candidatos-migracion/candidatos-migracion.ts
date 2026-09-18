import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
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
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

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
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        titulo: 'Solicitar migración',
        mensaje: `¿Iniciar el trámite de migración de ${c.alumno_nombre} ${c.alumno_apellido}? Quedará pendiente de revisión y aprobación del Director, quien elegirá la edición destino.`,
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
            this.snackBar.open('Solicitud de migración creada — pendiente de aprobación del Director', 'Cerrar', { duration: 5000 });
            this.candidatos.update(list => list.filter(x => x.id_alumno !== c.id_alumno));
          },
          error: (err) => {
            this.solicitando.set(null);
            this.snackBar.open(err.error?.detail || 'Error al solicitar migración', 'Cerrar', { duration: 4000 });
          },
        });
    });
  }

  irASolicitudes(): void {
    this.router.navigate(['/solicitudes']);
  }

  iniciales(c: CandidatoMigracion): string {
    const n = c.alumno_nombre || '?';
    const a = c.alumno_apellido || '';
    return ((n[0] || '?') + (a[0] || '')).toUpperCase();
  }
}
