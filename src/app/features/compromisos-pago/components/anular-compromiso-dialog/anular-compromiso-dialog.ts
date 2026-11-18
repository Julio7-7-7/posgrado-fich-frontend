import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CompromisoPagoService } from '../../services/compromiso-pago.service';
import { extraerMensajeError } from '../../../../core/utils/error-utils';

interface AnularCompromisoData {
  idCompromisoPago: number;
  alumnoNombre: string;
}

@Component({
  selector: 'app-anular-compromiso-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatDialogModule, MatFormFieldModule,
    MatInputModule, MatButtonModule, MatIconModule, MatSnackBarModule,
  ],
  templateUrl: './anular-compromiso-dialog.html',
})
export class AnularCompromisoDialog {
  private service = inject(CompromisoPagoService);
  private snackbar = inject(MatSnackBar);
  dialogRef = inject(MatDialogRef<AnularCompromisoDialog>);
  data = inject<AnularCompromisoData>(MAT_DIALOG_DATA);

  motivo = '';
  enviando = signal(false);

  anular(): void {
    const motivo = this.motivo.trim();
    if (!motivo) {
      this.snackbar.open('El motivo de la anulación es obligatorio', 'Cerrar', { duration: 3000 });
      return;
    }
    this.enviando.set(true);
    this.service.anular(this.data.idCompromisoPago, motivo).subscribe({
      next: () => { this.enviando.set(false); this.dialogRef.close(true); },
      error: err => {
        this.enviando.set(false);
        this.snackbar.open(extraerMensajeError(err, 'Error al anular el compromiso'), 'Cerrar', { duration: 3500 });
      },
    });
  }
}
