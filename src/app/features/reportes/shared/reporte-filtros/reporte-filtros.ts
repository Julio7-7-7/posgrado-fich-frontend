import { Component, computed, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  EdicionReporte,
  OpcionesReportes,
  PeriodoPreset,
  ReporteFiltros,
  aIso,
  rangoPreset,
} from '../../models/reporte.model';
import { etiquetaEdicion, fmtFecha, mesesDisponibles } from '../../utils/reporte-formato';

interface FiltroChip {
  label: string;
  valor: string;
  quitar: () => void;
}

/**
 * Barra de filtros común a los tres reportes.
 *
 * Va colapsada y muestra un resumen del periodo + chips con los filtros activos:
 * ocho selects en línea se desbordaban en cualquier pantalla mediana. Se despliega
 * recién cuando se quiere tocar algo, y el panel se lee por grupos.
 */
@Component({
  selector: 'app-reporte-filtros',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatNativeDateModule,
    MatSelectModule,
    MatTooltipModule,
  ],
  templateUrl: './reporte-filtros.html',
  styleUrl: './reporte-filtros.css',
})
export class ReporteFiltrosComponent {
  filtros = model.required<ReporteFiltros>();
  opciones = input.required<OpcionesReportes>();
  cambio = output<void>();

  abierto = signal(false);

  protected readonly meses = computed(() => mesesDisponibles(this.opciones().ediciones));

  protected readonly resumenPeriodo = computed(() => {
    const f = this.filtros();
    if (f.periodo === 'anual') return `Año ${f.anio}`;
    if (f.periodo === 'semestral') return `${f.semestre === 1 ? '1°' : '2°'} semestre ${f.anio}`;
    return `${fmtFecha(aIso(f.desde))} – ${fmtFecha(aIso(f.hasta))}`;
  });

  protected readonly versiones = computed(() => {
    const prog = this.opciones().programas.find(p => p.id_programa === this.filtros().id_programa);
    return prog?.versiones ?? [];
  });

  protected readonly ediciones = computed<EdicionReporte[]>(() => {
    const f = this.filtros();
    return this.opciones()
      .ediciones.filter(e => (f.id_programa ? e.id_programa === f.id_programa : true))
      .filter(e => (f.id_version ? e.id_programa_version === f.id_version : true));
  });

  protected readonly chips = computed<FiltroChip[]>(() => {
    const f = this.filtros();
    const o = this.opciones();
    const chips: FiltroChip[] = [];

    const carrera = o.carreras.find(c => c.id_carrera === f.id_carrera);
    if (f.id_carrera && carrera) {
      chips.push({
        label: 'Carrera',
        valor: carrera.nombre,
        quitar: () => this.patch({ id_carrera: null }),
      });
    }

    const modalidad = o.modalidades.find(m => m.id_modalidad_academica === f.id_modalidad_academica);
    if (f.id_modalidad_academica && modalidad) {
      chips.push({
        label: 'Modalidad',
        valor: modalidad.nombre,
        quitar: () => this.patch({ id_modalidad_academica: null }),
      });
    }

    const edicion = o.ediciones.find(e => e.id_programa_version_edicion === f.id_edicion);
    if (f.id_edicion && edicion) {
      chips.push({
        label: 'Edición',
        valor: `${edicion.programa} · ${edicion.edicion}ª · ${edicion.anio}-${edicion.semestre === 1 ? '1S' : '2S'}`,
        quitar: () => this.patch({ id_edicion: null }),
      });
    } else if (f.id_version) {
      const programa = o.programas.find(p => p.id_programa === f.id_programa);
      const version = programa?.versiones.find(v => v.id_programa_version === f.id_version);
      chips.push({
        label: 'Versión',
        valor: `${programa?.nombre ?? ''} · V${version?.version ?? ''}`,
        quitar: () => this.patch({ id_version: null, id_edicion: null }),
      });
    } else if (f.id_programa) {
      const programa = o.programas.find(p => p.id_programa === f.id_programa);
      chips.push({
        label: 'Programa',
        valor: programa?.nombre ?? '',
        quitar: () => this.patch({ id_programa: null, id_version: null, id_edicion: null }),
      });
    }

    return chips;
  });

  protected toggle(): void {
    this.abierto.update(v => !v);
  }

  protected limpiar(): void {
    this.patch({
      periodo: 'anual',
      id_carrera: null,
      id_modalidad_academica: null,
      id_programa: null,
      id_version: null,
      id_edicion: null,
    });
  }

  protected cambiarPeriodo(periodo: PeriodoPreset): void {
    this.patch({ periodo }, true);
  }

  protected cambiarAnio(anio: number): void {
    this.patch({ anio }, true);
  }

  protected cambiarSemestre(semestre: number): void {
    this.patch({ semestre: semestre === 1 ? 1 : 2 }, true);
  }

  protected cambiarCarrera(id: number): void {
    this.patch({ id_carrera: id === 0 ? null : id });
  }

  protected cambiarModalidad(id: number): void {
    this.patch({ id_modalidad_academica: id === 0 ? null : id });
  }

  protected cambiarPrograma(id: number): void {
    this.patch({ id_programa: id === 0 ? null : id, id_version: null, id_edicion: null });
  }

  protected cambiarVersion(id: number): void {
    this.patch({ id_version: id === 0 ? null : id, id_edicion: null });
  }

  protected cambiarEdicion(id: number): void {
    this.patch({ id_edicion: id === 0 ? null : id });
  }

  protected etiquetaEdicion(e: EdicionReporte): string {
    return etiquetaEdicion(e);
  }

  private patch(cambio: Partial<ReporteFiltros>, recalcularPeriodo = false): void {
    this.filtros.update(f => {
      const siguiente: ReporteFiltros = { ...f, ...cambio };
      if (recalcularPeriodo || cambio['periodo'] || cambio['anio'] || cambio['semestre']) {
        const rango = rangoPreset(siguiente);
        siguiente.desde = rango.desde;
        siguiente.hasta = rango.hasta;
      }
      return siguiente;
    });
    this.cambio.emit();
  }
}
