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
import { UploadBoxComponent } from '../../../../shared/components/upload-box/upload-box';
import { DocumentacionService } from '../../services/documentacion.service';

export interface ReactivarBecaDialogData {
  idDetalle: number;
}

@Component({
  selector: 'app-reactivar-beca-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSnackBarModule,
    MatProgressSpinnerModule, UploadBoxComponent,
  ],
  templateUrl: './reactivar-beca-dialog.html',
  styleUrl: './reactivar-beca-dialog.css',
})
export class ReactivarBecaDialogComponent {
  private dialogRef = inject(MatDialogRef<ReactivarBecaDialogComponent>);
  readonly data: ReactivarBecaDialogData = inject(MAT_DIALOG_DATA);
  private service = inject(DocumentacionService);
  private snackbar = inject(MatSnackBar);

  motivo = signal('');
  archivoNombre = signal('');
  archivoTamano = signal('');
  respaldoBase64 = signal<string | null>(null);
  guardando = signal(false);

  puedeGuardar = computed(() => this.motivo().trim().length > 0 && !!this.respaldoBase64());

  onFileSelected(file: File): void {
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      this.snackbar.open('Solo se aceptan imágenes (JPG, PNG, GIF, WebP) o PDF', 'Cerrar', { duration: 4000 });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.snackbar.open('El archivo no puede superar 10 MB', 'Cerrar', { duration: 4000 });
      return;
    }
    this.archivoNombre.set(file.name);
    this.archivoTamano.set(`${(file.size / 1024).toFixed(0)} KB`);
    const reader = new FileReader();
    reader.onload = () => this.respaldoBase64.set(reader.result as string);
    reader.onerror = () => this.snackbar.open('Error al leer el archivo', 'Cerrar', { duration: 4000 });
    reader.readAsDataURL(file);
  }

  quitarArchivo(): void {
    this.archivoNombre.set('');
    this.archivoTamano.set('');
    this.respaldoBase64.set(null);
  }

  guardar(): void {
    const respaldo = this.respaldoBase64();
    if (!this.puedeGuardar() || this.guardando() || !respaldo) return;
    this.guardando.set(true);
    this.service.reactivarBeca(this.data.idDetalle, this.motivo().trim(), respaldo).subscribe({
      next: () => {
        this.guardando.set(false);
        this.snackbar.open('Beca reactivada', 'Cerrar', { duration: 2500 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al reactivar la beca', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }
}
