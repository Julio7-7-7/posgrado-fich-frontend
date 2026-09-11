import { AfterViewInit, Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { InscripcionEdicionItem } from '../../models/inscripcion-edicion.model';
import { nombreCompleto, inicialesNombre } from '../../../../core/utils/nombre-utils';
import { LOGO_UPGC } from '../../../../core/utils/imagenes';

export interface RotuloDialogData {
  items: InscripcionEdicionItem[];
  programa: string;
  version: number;
  edicion: number;
  anio: number;
  semestre: number;
}

const POR_PAGINA = 6;

@Component({
  selector: 'app-rotulo-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule, MatButtonModule, MatCheckboxModule,
    MatFormFieldModule, MatInputModule,
  ],
  templateUrl: './rotulo-dialog.html',
  styleUrl: './rotulo-dialog.css',
})
export class RotuloDialogComponent implements AfterViewInit, OnDestroy {
  private dialogRef = inject(MatDialogRef<RotuloDialogComponent>);
  readonly data: RotuloDialogData = inject(MAT_DIALOG_DATA);

  nombreCompleto = nombreCompleto;
  inicialesNombre = inicialesNombre;
  readonly logoUpgc = LOGO_UPGC;

  busqueda = signal('');
  selectedIds = signal<number[]>([]);

  filtrados = computed(() => {
    const term = this.busqueda().trim().toLowerCase();
    if (!term) return this.data.items;
    return this.data.items.filter(i =>
      i.alumno.nombre.toLowerCase().includes(term) ||
      i.alumno.apellido.toLowerCase().includes(term) ||
      (i.alumno.ci || '').toLowerCase().includes(term) ||
      (i.alumno.numero_registro || '').toLowerCase().includes(term)
    );
  });

  todosSeleccionados = computed(() => {
    const filt = this.filtrados();
    return filt.length > 0 && filt.every(i => this.selectedIds().includes(i.id_detalle_programa_alumno));
  });

  seleccionCount = computed(() => this.selectedIds().length);

  itemsSeleccionados = computed(() =>
    this.data.items.filter(i => this.selectedIds().includes(i.id_detalle_programa_alumno))
  );

  paginas = computed(() => {
    const out: InscripcionEdicionItem[][] = [];
    const sel = this.itemsSeleccionados();
    for (let i = 0; i < sel.length; i += POR_PAGINA) {
      out.push(sel.slice(i, i + POR_PAGINA));
    }
    return out;
  });

  ngAfterViewInit(): void {
    document.body.classList.add('rotulo-dialog-open');
  }

  ngOnDestroy(): void {
    document.body.classList.remove('rotulo-dialog-open');
  }

  toggle(id: number): void {
    if (this.selectedIds().includes(id)) {
      this.selectedIds.update(s => s.filter(x => x !== id));
    } else {
      this.selectedIds.update(s => [...s, id]);
    }
  }

  toggleAll(): void {
    if (this.todosSeleccionados()) {
      const filt = this.filtrados();
      this.selectedIds.update(s => s.filter(x => !filt.some(i => i.id_detalle_programa_alumno === x)));
    } else {
      const ids = this.filtrados().map(i => i.id_detalle_programa_alumno);
      this.selectedIds.update(s => Array.from(new Set([...s, ...ids])));
    }
  }

  ident(item: InscripcionEdicionItem): string {
    return item.alumno.numero_registro || item.alumno.ci || '—';
  }

  contexto(): string {
    const d = this.data;
    return `${d.programa} · V${d.version} · E${d.edicion} · ${d.anio}-S${d.semestre}`;
  }

  imprimir(): void {
    window.print();
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
