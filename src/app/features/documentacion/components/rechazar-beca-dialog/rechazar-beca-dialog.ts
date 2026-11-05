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
import { DocumentacionService } from '../../services/documentacion.service';

export interface RechazarBecaDialogData {
  idDetalle: number;
}

@Component({
  selector: 'app-rechazar-beca-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSnackBarModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './rechazar-beca-dialog.html',
  styleUrl: './rechazar-beca-dialog.css',
})
export class RechazarBecaDialogComponent {
  private dialogRef = inject(MatDialogRef<RechazarBecaDialogComponent>);
  readonly data: RechazarBecaDialogData = inject(MAT_DIALOG_DATA);
  private service = inject(DocumentacionService);
  private snackbar = inject(MatSnackBar);

  motivo = signal('');
  guardando = signal(false);

  puedeGuardar = computed(() => this.motivo().trim().length > 0);

  guardar(): void {
    if (!this.puedeGuardar() || this.guardando()) return;
    this.guardando.set(true);
    this.service.rechazarBeca(this.data.idDetalle, this.motivo().trim()).subscribe({
      next: () => {
        this.guardando.set(false);
        this.snackbar.open('Beca rechazada', 'Cerrar', { duration: 2500 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al rechazar la beca', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }
}
