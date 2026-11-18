import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { CompromisoPagoService } from '../../services/compromiso-pago.service';
import { CompromisoPago } from '../../models/compromiso-pago.model';

@Component({
  selector: 'app-compromisos-list',
  standalone: true,
  imports: [CommonModule, RouterModule, MatTableModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatSnackBarModule, MatTooltipModule],
  templateUrl: './compromisos-list.html',
  styleUrl: './compromisos-list.css',
})
export class CompromisosListComponent implements OnInit {
  private service = inject(CompromisoPagoService);
  private snackbar = inject(MatSnackBar);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  listaTotal = signal<CompromisoPago[]>([]);
  isLoading = signal(true);
  showAnulados = signal(false);

  listaVigentes = computed(() => this.listaTotal().filter(c => c.estado === 'vigente'));
  listaAnulados = computed(() => this.listaTotal().filter(c => c.estado === 'anulado'));
  total = computed(() => this.listaTotal().length);

  columnas: string[] = ['numero', 'alumno', 'programa', 'version', 'estado'];

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.service.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => { this.listaTotal.set(data); this.isLoading.set(false); },
      error: () => {
        this.isLoading.set(false);
        this.snackbar.open('Error al sincronizar compromisos de pago', 'Cerrar', { duration: 4000 });
      },
    });
  }

  abrir(c: CompromisoPago): void {
    this.router.navigate(['/compromisos-pago', c.id_compromiso_pago]);
  }
}
