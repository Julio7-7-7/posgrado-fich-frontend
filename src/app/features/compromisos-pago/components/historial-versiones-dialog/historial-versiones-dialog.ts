import { Component, Inject, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { diffWords } from 'diff';
import { CompromisoPagoService } from '../../services/compromiso-pago.service';
import { CompromisoPagoVersion } from '../../models/compromiso-pago.model';

export interface HistorialVersionesDialogData {
  idCompromisoPago: number;
}

function textoSinHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

@Component({
  selector: 'app-historial-versiones-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule, MatButtonModule, MatProgressSpinnerModule],
  templateUrl: './historial-versiones-dialog.html',
  styleUrl: './historial-versiones-dialog.css',
})
export class HistorialVersionesDialogComponent implements OnInit {
  private service = inject(CompromisoPagoService);

  versiones = signal<CompromisoPagoVersion[]>([]);
  cargando = signal(true);
  seleccionAnterior = signal<number | null>(null);
  seleccionActual = signal<number | null>(null);

  diff = computed(() => {
    const versiones = this.versiones();
    const anterior = versiones.find(v => v.numero_version === this.seleccionAnterior());
    const actual = versiones.find(v => v.numero_version === this.seleccionActual());
    if (!anterior || !actual) return null;
    return diffWords(textoSinHtml(anterior.contenido_html), textoSinHtml(actual.contenido_html));
  });

  constructor(
    public dialogRef: MatDialogRef<HistorialVersionesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: HistorialVersionesDialogData,
  ) {}

  formatearFecha(iso: string): string {
    const d = new Date(iso);
    const fecha = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return `${fecha} ${hora}`;
  }

  ngOnInit(): void {
    this.service.versiones(this.data.idCompromisoPago).subscribe({
      next: versiones => {
        this.versiones.set(versiones);
        this.cargando.set(false);
        if (versiones.length >= 2) {
          this.seleccionAnterior.set(versiones[versiones.length - 2].numero_version);
          this.seleccionActual.set(versiones[versiones.length - 1].numero_version);
        }
      },
      error: () => this.cargando.set(false),
    });
  }
}
