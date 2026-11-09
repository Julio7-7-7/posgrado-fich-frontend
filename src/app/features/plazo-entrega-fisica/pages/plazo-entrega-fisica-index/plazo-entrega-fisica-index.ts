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
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { TipoPrograma } from '../../../tipo-programa/models/tipo-programa.model';
import { PlazoEntregaFisicaService } from '../../services/plazo-entrega-fisica.service';

@Component({
  selector: 'app-plazo-entrega-fisica-index',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule,
    MatTableModule, MatTooltipModule, MatSnackBarModule,
  ],
  templateUrl: './plazo-entrega-fisica-index.html',
  styleUrl: './plazo-entrega-fisica-index.css',
})
export class PlazoEntregaFisicaIndexComponent implements OnInit {
  private service = inject(TipoProgramaService);
  private plazoService = inject(PlazoEntregaFisicaService);
  private router = inject(Router);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  listaTotal = signal<TipoPrograma[]>([]);
  terminoBusqueda = signal('');
  isLoading = signal(true);

  formAplicarTodosVisible = signal(false);
  diasHabilesTodos = signal<number | null>(10);
  motivoTodos = signal('');
  aplicandoATodos = signal(false);

  columnas: string[] = ['numero', 'nombre', 'estado'];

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
    this.router.navigate(['/plazo-entrega-fisica', tipo.id_tipo_programa]);
  }

  abrirFormAplicarTodos(): void {
    this.diasHabilesTodos.set(10);
    this.motivoTodos.set('');
    this.formAplicarTodosVisible.set(true);
  }

  cancelarFormAplicarTodos(): void {
    this.formAplicarTodosVisible.set(false);
  }

  aplicarATodos(): void {
    const dias = this.diasHabilesTodos();
    if (!dias || dias <= 0) {
      this.snackbar.open('Completá los días hábiles de plazo', 'OK', { duration: 3500 });
      return;
    }

    this.aplicandoATodos.set(true);
    this.plazoService.aplicarATodos({
      dias_habiles_plazo: dias,
      motivo: this.motivoTodos().trim() || null,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resultado) => {
        this.aplicandoATodos.set(false);
        this.formAplicarTodosVisible.set(false);
        this.snackbar.open(`Plazo activado para los ${resultado.length} tipos de programa`, 'OK', { duration: 3500 });
      },
      error: (err) => {
        this.aplicandoATodos.set(false);
        this.snackbar.open(err.error?.detail || 'Error al aplicar el plazo a todos', 'Cerrar', { duration: 4000 });
      },
    });
  }
}
