import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NotaCandidato } from '../../../alumno/models/solicitud-incorporacion.model';

export type TramiteTipo = 'incorporacion' | 'migracion' | 'reincorporacion';

export interface TramiteInfoDialogData {
  tipo: TramiteTipo;
  alumnoNombre: string;
  alumnoCi?: string | null;
  situacionActual: string[];
  situacionFutura: string[];
  notas?: NotaCandidato[];
}

@Component({
  selector: 'app-tramite-info-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './tramite-info-dialog.html',
  styleUrl: './tramite-info-dialog.css',
})
export class TramiteInfoDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<TramiteInfoDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: TramiteInfoDialogData,
  ) {}

  get titulo(): string {
    switch (this.data.tipo) {
      case 'incorporacion': return 'Solicitar incorporación';
      case 'migracion': return 'Solicitar migración';
      case 'reincorporacion': return 'Solicitar reincorporación';
    }
  }

  get icono(): string {
    switch (this.data.tipo) {
      case 'incorporacion': return 'person_add';
      case 'migracion': return 'sync_alt';
      case 'reincorporacion': return 'restart_alt';
    }
  }

  onCancelar(): void {
    this.dialogRef.close(false);
  }

  onConfirmar(): void {
    this.dialogRef.close(true);
  }
}
