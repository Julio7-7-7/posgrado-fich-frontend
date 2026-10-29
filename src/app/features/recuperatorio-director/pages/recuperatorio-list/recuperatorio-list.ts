import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { RecuperatorioService } from '../../services/recuperatorio.service';
import { ModuloVencidoIncompleto } from '../../models/recuperatorio.model';

@Component({
  selector: 'app-recuperatorio-list',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule, MatButtonModule, MatProgressSpinnerModule, MatTableModule, MatTooltipModule,
  ],
  templateUrl: './recuperatorio-list.html',
  styleUrl: './recuperatorio-list.css',
})
export class RecuperatorioListComponent implements OnInit {
  private service = inject(RecuperatorioService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  lista = signal<ModuloVencidoIncompleto[]>([]);
  isLoading = signal(true);

  columnas: string[] = ['numero', 'programa', 'edicion', 'modulo', 'docente', 'pendientes'];

  totalModulos = computed(() => this.lista().length);
  totalPendientes = computed(() => this.lista().reduce((acc, m) => acc + m.alumnos_pendientes.length, 0));

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.service.getVencidosIncompletos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.lista.set(data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  irACargar(modulo: ModuloVencidoIncompleto): void {
    this.router.navigate(['/recuperatorios', modulo.id_detalle_programa_modulo]);
  }
}
