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
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';

export interface RetirarAdministrativoDialogData {
  item: {
    id_detalle_programa_alumno: number;
    alumno: { nombre: string; apellido: string; ci: string | null };
  };
}

@Component({
  selector: 'app-retirar-administrativo-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSnackBarModule,
    MatProgressSpinnerModule, UploadBoxComponent,
  ],
  templateUrl: './retirar-administrativo-dialog.html',
  styleUrl: './retirar-administrativo-dialog.css',
})
export class RetirarAdministrativoDialogComponent {
  private dialogRef = inject(MatDialogRef<RetirarAdministrativoDialogComponent>);
  readonly data: RetirarAdministrativoDialogData = inject(MAT_DIALOG_DATA);
  private service = inject(InscripcionEdicionService);
  private snackbar = inject(MatSnackBar);

  motivo = signal('');
  archivoNombre = signal('');
  archivoTamano = signal('');
  respaldoBase64 = signal<string | null>(null);
  guardando = signal(false);

  puedeGuardar = computed(() => this.motivo().trim().length > 0);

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
    if (!this.puedeGuardar() || this.guardando()) return;
    this.guardando.set(true);
    this.service.retirarAdministrativo(this.data.item.id_detalle_programa_alumno, {
      motivo: this.motivo().trim(),
      respaldo: this.respaldoBase64(),
    }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.snackbar.open('Alumno retirado administrativamente. Beca anulada y documentos pendientes rechazados.', 'Cerrar', { duration: 4500 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al retirar al alumno', 'Cerrar', { duration: 5000 });
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }
}
