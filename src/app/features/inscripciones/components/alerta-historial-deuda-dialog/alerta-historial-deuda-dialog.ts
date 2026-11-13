import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { HistorialDeudaResponse } from '../../../alumno/models/historial-deuda.model';

export interface AlertaHistorialDeudaData {
  historial: HistorialDeudaResponse;
  /** Autoservicio del portal: nivel 'deuda' bloquea sin opción de continuar. */
  bloqueoDuro?: boolean;
}

export interface AlertaHistorialDeudaResultado {
  continuar: boolean;
  justificacion?: string;
}

@Component({
  selector: 'app-alerta-historial-deuda-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatSnackBarModule,
  ],
  templateUrl: './alerta-historial-deuda-dialog.html',
  styleUrl: './alerta-historial-deuda-dialog.css',
})
export class AlertaHistorialDeudaDialog {
  private snackbar = inject(MatSnackBar);
  dialogRef = inject(MatDialogRef<AlertaHistorialDeudaDialog>);
  data = inject<AlertaHistorialDeudaData>(MAT_DIALOG_DATA);

  justificacion = '';

  esDeuda = this.data.historial.nivel === 'deuda';
  esBloqueoDuro = this.esDeuda && !!this.data.bloqueoDuro;

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  cancelar(): void {
    this.dialogRef.close({ continuar: false } as AlertaHistorialDeudaResultado);
  }

  continuarSinDeuda(): void {
    this.dialogRef.close({ continuar: true } as AlertaHistorialDeudaResultado);
  }

  inscribirDeTodosModos(): void {
    const justificacion = this.justificacion.trim();
    if (!justificacion) {
      this.snackbar.open('La justificación es obligatoria para inscribir de todos modos', 'Cerrar', { duration: 3500 });
      return;
    }
    this.dialogRef.close({ continuar: true, justificacion } as AlertaHistorialDeudaResultado);
  }
}
