import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { PlazoEntregaFisicaService } from '../../services/plazo-entrega-fisica.service';
import { PlazoEntregaFisica } from '../../models/plazo-entrega-fisica.model';
import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';

@Component({
  selector: 'app-plazo-entrega-fisica-detalle',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatInputModule, MatFormFieldModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatTooltipModule,
  ],
  templateUrl: './plazo-entrega-fisica-detalle.html',
  styleUrl: './plazo-entrega-fisica-detalle.css',
})
export class PlazoEntregaFisicaDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(PlazoEntregaFisicaService);
  private tipoProgramaService = inject(TipoProgramaService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  tipoProgramaId = 0;
  tipoProgramaNombre = signal('');

  plazos = signal<PlazoEntregaFisica[]>([]);
  loading = signal(true);
  guardando = signal(false);

  formVisible = signal(false);
  diasHabilesPlazo = signal<number | null>(10);
  motivo = signal('');

  ngOnInit(): void {
    this.tipoProgramaId = Number(this.route.snapshot.paramMap.get('id'));
    this.cargarDatos();
  }

  private cargarDatos(): void {
    this.loading.set(true);
    this.tipoProgramaService.getById(this.tipoProgramaId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (tp) => this.tipoProgramaNombre.set(tp.nombre),
    });

    this.service.getAll(this.tipoProgramaId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (datos) => {
        this.plazos.set(datos);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  irAtras(): void {
    this.router.navigate(['/plazo-entrega-fisica']);
  }

  formatearFecha(iso: string): string {
    const d = new Date(iso);
    return `${d.toLocaleDateString('es-BO')} ${d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })}`;
  }

  abrirForm(): void {
    this.diasHabilesPlazo.set(10);
    this.motivo.set('');
    this.formVisible.set(true);
  }

  cancelarForm(): void {
    this.formVisible.set(false);
  }

  guardarNuevoPlazo(): void {
    const dias = this.diasHabilesPlazo();
    if (!dias || dias <= 0) {
      this.snackbar.open('Completá los días hábiles de plazo', 'OK', { duration: 3500 });
      return;
    }

    this.guardando.set(true);
    this.service.create({
      id_tipo_programa: this.tipoProgramaId,
      dias_habiles_plazo: dias,
      motivo: this.motivo().trim() || null,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.formVisible.set(false);
        this.cargarDatos();
        this.snackbar.open('Nuevo plazo de entrega física activado', 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err.error?.detail || 'Error al crear el plazo', 'Cerrar', { duration: 4000 });
      },
    });
  }
}
