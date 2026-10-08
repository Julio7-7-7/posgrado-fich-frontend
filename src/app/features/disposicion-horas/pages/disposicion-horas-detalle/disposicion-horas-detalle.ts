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
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { DisposicionHorasService } from '../../services/disposicion-horas.service';
import { DisposicionHoras } from '../../models/disposicion-horas.model';
import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-disposicion-horas-detalle',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatInputModule, MatFormFieldModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './disposicion-horas-detalle.html',
  styleUrl: './disposicion-horas-detalle.css',
})
export class DisposicionHorasDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(DisposicionHorasService);
  private tipoProgramaService = inject(TipoProgramaService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialog = inject(MatDialog);

  tipoProgramaId = 0;
  tipoProgramaNombre = signal('');

  configuraciones = signal<DisposicionHoras[]>([]);
  loading = signal(true);
  guardando = signal(false);
  activando = signal<number | null>(null);

  formVisible = signal(false);
  horasTotalesPorCredito = signal<number | null>(10);
  creditosMinimos = signal<number | null>(null);
  diasMinimosModulo = signal<number | null>(30);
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
      next: (configs) => {
        this.configuraciones.set(configs);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  irAtras(): void {
    this.router.navigate(['/disposicion-horas']);
  }

  formatearFecha(iso: string): string {
    const d = new Date(iso);
    return `${d.toLocaleDateString('es-BO')} ${d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })}`;
  }

  abrirForm(): void {
    this.horasTotalesPorCredito.set(10);
    this.creditosMinimos.set(null);
    this.diasMinimosModulo.set(30);
    this.motivo.set('');
    this.formVisible.set(true);
  }

  cancelarForm(): void {
    this.formVisible.set(false);
  }

  guardarNuevaConfiguracion(): void {
    const horasPorCredito = this.horasTotalesPorCredito();
    const creditosMin = this.creditosMinimos();
    const diasMin = this.diasMinimosModulo();
    if (!horasPorCredito || horasPorCredito <= 0 || !creditosMin || creditosMin <= 0 || !diasMin || diasMin <= 0) {
      this.snackbar.open('Completá horas totales por crédito, créditos mínimos y días mínimos del módulo', 'OK', { duration: 3500 });
      return;
    }

    this.guardando.set(true);
    this.service.create({
      id_tipo_programa: this.tipoProgramaId,
      horas_totales_por_credito: horasPorCredito,
      creditos_minimos: creditosMin,
      dias_minimos_modulo: diasMin,
      motivo: this.motivo().trim() || null,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (nueva) => {
        this.configuraciones.update(list => [nueva, ...list.map(c => ({ ...c, estado: 'inactivo' as const }))]);
        this.guardando.set(false);
        this.formVisible.set(false);
        this.snackbar.open('Nueva disposición de horas activada', 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err.error?.detail || 'Error al crear la configuración', 'Cerrar', { duration: 4000 });
      },
    });
  }

  activar(config: DisposicionHoras): void {
    if (config.estado === 'activo') return;
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        titulo: 'Activar disposición de horas',
        mensaje: `¿Volver a activar esta configuración (creada el ${new Date(config.created_at).toLocaleDateString('es-BO')})? Se desactivará la que esté activa ahora.`,
      },
    });
    dialogRef.afterClosed().subscribe(ok => {
      if (!ok) return;
      this.activando.set(config.id_disposicion_horas);
      this.service.activar(config.id_disposicion_horas).pipe(
        takeUntilDestroyed(this.destroyRef),
      ).subscribe({
        next: () => {
          this.activando.set(null);
          this.cargarDatos();
          this.snackbar.open('Configuración activada', 'OK', { duration: 3000 });
        },
        error: (err) => {
          this.activando.set(null);
          this.snackbar.open(err.error?.detail || 'Error al activar', 'Cerrar', { duration: 4000 });
        },
      });
    });
  }
}
