import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { TipoPrograma } from '../../../tipo-programa/models/tipo-programa.model';
import { duracionLabel } from '../../../../core/utils/duracion-utils';

@Component({
  selector: 'app-disposicion-horas-index',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule,
    MatTableModule, MatTooltipModule,
  ],
  templateUrl: './disposicion-horas-index.html',
  styleUrl: './disposicion-horas-index.css',
})
export class DisposicionHorasIndexComponent implements OnInit {
  private service = inject(TipoProgramaService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  listaTotal = signal<TipoPrograma[]>([]);
  terminoBusqueda = signal('');
  isLoading = signal(true);

  columnas: string[] = ['numero', 'nombre', 'duracion', 'estado'];

  totalTipos = computed(() => this.listaTotal().length);
  totalActivos = computed(() => this.listaTotal().filter(t => t.estado === 'activo').length);

  lista = computed(() => {
    const busqueda = this.terminoBusqueda().toLowerCase();
    return this.listaTotal()
      .filter(t => t.nombre.toLowerCase().includes(busqueda))
      .sort((a, b) => {
        if (a.estado !== b.estado) return a.estado === 'activo' ? -1 : 1;
        return a.nombre.localeCompare(b.nombre);
      });
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.service.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.listaTotal.set(data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  irADetalle(tipo: TipoPrograma): void {
    this.router.navigate(['/disposicion-horas', tipo.id_tipo_programa]);
  }

  duracionLabel = duracionLabel;
}
