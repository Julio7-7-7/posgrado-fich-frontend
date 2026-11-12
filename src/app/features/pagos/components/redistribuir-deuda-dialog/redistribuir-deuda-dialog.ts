import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { UploadBoxComponent } from '../../../../shared/components/upload-box/upload-box';
import { RedistribucionService } from '../../services/redistribucion.service';
import {
  AlumnoRetiradoPendiente, ModuloEdicionOpcion, ParticipantesRedistribucion,
  MetodoRedistribucion, RedistribucionPreviewResponse,
} from '../../models/redistribucion.model';

export interface RedistribuirDeudaDialogData {
  idProgramaVersionEdicion: number;
  retiradosPendientes: AlumnoRetiradoPendiente[];
  modulos: ModuloEdicionOpcion[];
}

@Component({
  selector: 'app-redistribuir-deuda-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule,
    MatProgressSpinnerModule, MatTooltipModule, UploadBoxComponent,
  ],
  templateUrl: './redistribuir-deuda-dialog.html',
  styleUrl: './redistribuir-deuda-dialog.css',
})
export class RedistribuirDeudaDialogComponent {
  private dialogRef = inject(MatDialogRef<RedistribuirDeudaDialogComponent>);
  readonly data: RedistribuirDeudaDialogData = inject(MAT_DIALOG_DATA);
  private service = inject(RedistribucionService);
  private snackbar = inject(MatSnackBar);

  idModuloCorte = signal<number | null>(null);
  participantes = signal<ParticipantesRedistribucion>('todos');
  metodo = signal<MetodoRedistribucion>('igualitario');

  previsualizando = signal(false);
  preview = signal<RedistribucionPreviewResponse | null>(null);

  motivo = signal('');
  archivoNombre = signal('');
  archivoTamano = signal('');
  respaldoBase64 = signal<string | null>(null);
  guardando = signal(false);

  puedePrevisualizar = computed(() => this.idModuloCorte() !== null);
  puedeConfirmar = computed(() => !!this.preview() && this.motivo().trim().length > 0 && !!this.respaldoBase64());

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  previsualizar(): void {
    const idCorte = this.idModuloCorte();
    if (!this.puedePrevisualizar() || this.previsualizando() || idCorte === null) return;
    this.previsualizando.set(true);
    this.preview.set(null);
    this.service.preview({
      id_programa_version_edicion: this.data.idProgramaVersionEdicion,
      id_detalle_programa_modulo_corte: idCorte,
      participantes: this.participantes(),
      metodo: this.metodo(),
    }).subscribe({
      next: (resultado) => {
        this.previsualizando.set(false);
        this.preview.set(resultado);
      },
      error: (err) => {
        this.previsualizando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al calcular la redistribución', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cambiarConfiguracion(): void {
    this.preview.set(null);
  }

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

  confirmar(): void {
    const idCorte = this.idModuloCorte();
    const respaldo = this.respaldoBase64();
    if (!this.puedeConfirmar() || this.guardando() || idCorte === null || !respaldo) return;
    this.guardando.set(true);
    this.service.crear({
      id_programa_version_edicion: this.data.idProgramaVersionEdicion,
      id_detalle_programa_modulo_corte: idCorte,
      participantes: this.participantes(),
      metodo: this.metodo(),
      motivo: this.motivo().trim(),
      respaldo,
    }).subscribe({
      next: () => {
        this.guardando.set(false);
        this.snackbar.open('Deuda redistribuida', 'Cerrar', { duration: 2500 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al redistribuir la deuda', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }
}
