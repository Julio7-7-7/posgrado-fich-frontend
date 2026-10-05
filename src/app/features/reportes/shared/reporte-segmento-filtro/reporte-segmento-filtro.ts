import { Component, computed, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { EdicionReporte, OpcionesReportes, SegmentoFiltro } from '../../models/reporte.model';
import { etiquetaEdicion } from '../../utils/reporte-formato';

/**
 * Selector compacto programa → versión → edición para una sección de reporte.
 *
 * Pisa el filtro global solo para esa sección mientras esté activo; "Usar filtro
 * general" lo limpia y la sección vuelve a heredar el filtro de arriba.
 */
@Component({
  selector: 'app-reporte-segmento-filtro',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatSelectModule, MatTooltipModule],
  templateUrl: './reporte-segmento-filtro.html',
  styleUrl: './reporte-segmento-filtro.css',
})
export class ReporteSegmentoFiltroComponent {
  segmento = model.required<SegmentoFiltro>();
  opciones = input.required<OpcionesReportes>();
  cambio = output<void>();

  protected readonly activo = computed(() => {
    const s = this.segmento();
    return s.id_programa !== null || s.id_version !== null || s.id_edicion !== null;
  });

  protected readonly versiones = computed(() => {
    const prog = this.opciones().programas.find(p => p.id_programa === this.segmento().id_programa);
    return prog?.versiones ?? [];
  });

  protected readonly ediciones = computed<EdicionReporte[]>(() => {
    const s = this.segmento();
    return this.opciones()
      .ediciones.filter(e => (s.id_programa ? e.id_programa === s.id_programa : true))
      .filter(e => (s.id_version ? e.id_programa_version === s.id_version : true));
  });

  protected cambiarPrograma(id: number): void {
    this.patch({ id_programa: id === 0 ? null : id, id_version: null, id_edicion: null });
  }

  protected cambiarVersion(id: number): void {
    this.patch({ id_version: id === 0 ? null : id, id_edicion: null });
  }

  protected cambiarEdicion(id: number): void {
    this.patch({ id_edicion: id === 0 ? null : id });
  }

  protected limpiar(): void {
    this.patch({ id_programa: null, id_version: null, id_edicion: null });
  }

  protected etiquetaEdicion(e: EdicionReporte): string {
    return etiquetaEdicion(e);
  }

  private patch(cambio: Partial<SegmentoFiltro>): void {
    this.segmento.update(s => ({ ...s, ...cambio }));
    this.cambio.emit();
  }
}
