import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { OrdenPagoService } from '../../services/orden-pago.service';

export interface TutoriaDialogData {
  idDetalleProgramaAlumno: number;
  idDetalleProgramaModulo: number;
  moduloOrden: number;
  moduloNombre: string;
}

@Component({
  selector: 'app-tutoria-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSnackBarModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './tutoria-dialog.html',
  styleUrl: './tutoria-dialog.css',
})
export class TutoriaDialogComponent {
  private dialogRef = inject(MatDialogRef<TutoriaDialogComponent>);
  readonly data: TutoriaDialogData = inject(MAT_DIALOG_DATA);
  private service = inject(OrdenPagoService);
  private snackbar = inject(MatSnackBar);

  motivo = signal('');
  guardando = signal(false);

  puedeGuardar = computed(() => this.motivo().trim().length > 0);

  guardar(): void {
    if (!this.puedeGuardar() || this.guardando()) return;
    this.guardando.set(true);
    this.service.activarTutoria({
      id_detalle_programa_alumno: this.data.idDetalleProgramaAlumno,
      id_detalle_programa_modulo: this.data.idDetalleProgramaModulo,
      motivo: this.motivo().trim(),
    }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.snackbar.open('Tutoría activada — quedó como orden de pago emitida', 'Cerrar', { duration: 3000 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al activar la tutoría', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }
}
