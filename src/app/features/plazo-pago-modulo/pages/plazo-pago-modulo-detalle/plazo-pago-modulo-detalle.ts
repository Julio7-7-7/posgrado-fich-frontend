import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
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

import { PlazoPagoModuloService } from '../../services/plazo-pago-modulo.service';
import { PlazoPagoModulo } from '../../models/plazo-pago-modulo.model';
import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-plazo-pago-modulo-detalle',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatInputModule, MatFormFieldModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatTooltipModule,
  ],
  templateUrl: './plazo-pago-modulo-detalle.html',
  styleUrl: './plazo-pago-modulo-detalle.css',
})
export class PlazoPagoModuloDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(PlazoPagoModuloService);
  private tipoProgramaService = inject(TipoProgramaService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);

  puedeCrear = computed(() => this.auth.hasPermiso('plazo_pago_modulo.crear'));

  tipoProgramaId = 0;
  tipoProgramaNombre = signal('');

  plazos = signal<PlazoPagoModulo[]>([]);
  loading = signal(true);
  guardando = signal(false);

  formVisible = signal(false);
  diasHabilesPlazo = signal<number | null>(5);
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
    this.router.navigate(['/plazo-pago-modulo']);
  }

  formatearFecha(iso: string): string {
    const d = new Date(iso);
    return `${d.toLocaleDateString('es-BO')} ${d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })}`;
  }

  abrirForm(): void {
    this.diasHabilesPlazo.set(5);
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
        this.snackbar.open('Nuevo plazo de pago activado', 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err.error?.detail || 'Error al crear el plazo', 'Cerrar', { duration: 4000 });
      },
    });
  }
}
