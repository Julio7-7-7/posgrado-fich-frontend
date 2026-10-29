import { Component, Inject, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NotaService } from '../../../features/notas/services/nota.service';
import { NotaHistorialItem } from '../../../features/notas/models/nota.model';
import { mediaUrl } from '../../../core/services/media.service';

export interface NotaHistorialDialogData {
  idNota: number;
  moduloNombre: string;
}

@Component({
  selector: 'app-nota-historial-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule],
  templateUrl: './nota-historial-dialog.html',
  styleUrl: './nota-historial-dialog.css',
})
export class NotaHistorialDialogComponent implements OnInit {
  private service = inject(NotaService);

  registros = signal<NotaHistorialItem[]>([]);
  cargando = signal(true);
  error = signal(false);

  constructor(
    public dialogRef: MatDialogRef<NotaHistorialDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: NotaHistorialDialogData,
  ) {}

  ngOnInit(): void {
    this.service.getHistorialDeNota(this.data.idNota).subscribe({
      next: r => { this.registros.set(r); this.cargando.set(false); },
      error: () => { this.error.set(true); this.cargando.set(false); },
    });
  }

  formatFecha(iso: string): string {
    return new Date(iso).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  mediaUrl(ruta: string | null): string {
    return mediaUrl(ruta);
  }
}
