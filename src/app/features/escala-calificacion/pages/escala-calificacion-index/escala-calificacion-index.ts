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
import { EscalaCalificacionService } from '../../services/escala-calificacion.service';
import { Tramo } from '../../models/escala-calificacion.model';

@Component({
  selector: 'app-escala-calificacion-index',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule,
    MatTableModule, MatTooltipModule,
  ],
  templateUrl: './escala-calificacion-index.html',
  styleUrl: './escala-calificacion-index.css',
})
export class EscalaCalificacionIndexComponent implements OnInit {
  private tipoProgramaService = inject(TipoProgramaService);
  private escalaService = inject(EscalaCalificacionService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  listaTotal = signal<TipoPrograma[]>([]);
  tramosPorTipo = signal<Record<number, Tramo[]>>({});
  terminoBusqueda = signal('');
  isLoading = signal(true);

  columnas: string[] = ['numero', 'nombre', 'escala'];

  totalTipos = computed(() => this.listaTotal().length);

  lista = computed(() => {
    const busqueda = this.terminoBusqueda().toLowerCase();
    return this.listaTotal()
      .filter(t => t.nombre.toLowerCase().includes(busqueda))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.tipoProgramaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.listaTotal.set(data);
        this.isLoading.set(false);
        for (const tipo of data) {
          this.escalaService.getAll(tipo.id_tipo_programa).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (escalas) => {
              const activa = escalas.find(e => e.estado === 'activo');
              if (activa) {
                this.tramosPorTipo.update(map => ({ ...map, [tipo.id_tipo_programa]: activa.tramos }));
              }
            },
          });
        }
      },
      error: () => this.isLoading.set(false),
    });
  }

  tramosDe(idTipoPrograma: number): Tramo[] {
    return this.tramosPorTipo()[idTipoPrograma] || [];
  }

  irADetalle(tipo: TipoPrograma): void {
    this.router.navigate(['/escala-notas', tipo.id_tipo_programa]);
  }
}
