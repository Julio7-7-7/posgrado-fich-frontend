import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';

import { PlantillaCompromisoPagoService } from '../../services/plantilla-compromiso-pago.service';
import { PlantillaCompromisoPago } from '../../models/compromiso-pago.model';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-plantillas-list',
  standalone: true,
  imports: [
    CommonModule, RouterModule, MatTableModule, MatButtonModule, MatIconModule,
    MatSlideToggleModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  templateUrl: './plantillas-list.html',
  styleUrl: './plantillas-list.css',
})
export class PlantillasListComponent implements OnInit {
  private service = inject(PlantillaCompromisoPagoService);
  private snackbar = inject(MatSnackBar);
  private router = inject(Router);
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  canGestionar = computed(() => this.auth.hasPermiso('compromisos_pago.gestionar'));

  listaTotal = signal<PlantillaCompromisoPago[]>([]);
  isLoading = signal(true);
  showInactivos = signal(false);

  listaActivos = computed(() => this.listaTotal().filter(p => p.estado === 'activo'));
  listaInactivos = computed(() => this.listaTotal().filter(p => p.estado === 'inactivo'));
  totalPlantillas = computed(() => this.listaTotal().length);

  columnas: string[] = ['numero', 'tipo_programa', 'variante_beca', 'nombre', 'estado'];

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.service.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => { this.listaTotal.set(data); this.isLoading.set(false); },
      error: () => {
        this.isLoading.set(false);
        this.snackbar.open('Error al sincronizar plantillas', 'Cerrar', { duration: 4000 });
      },
    });
  }

  abrirFormulario(registro?: PlantillaCompromisoPago): void {
    this.router.navigate(['/compromisos-pago/plantillas', registro ? registro.id_plantilla_compromiso_pago : 'nueva']);
  }

  toggleEstado(event: MatSlideToggleChange, registro: PlantillaCompromisoPago): void {
    const nuevoEstado = registro.estado === 'activo' ? 'inactivo' : 'activo';
    this.service.editar(registro.id_plantilla_compromiso_pago, { estado: nuevoEstado }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: actualizada => {
        this.listaTotal.update(lista => lista.map(p => p.id_plantilla_compromiso_pago === actualizada.id_plantilla_compromiso_pago ? actualizada : p));
        this.snackbar.open(`Plantilla "${registro.nombre}" ${nuevoEstado === 'activo' ? 'activada' : 'desactivada'}`, 'OK', { duration: 3000 });
      },
      error: () => {
        event.source.checked = registro.estado === 'activo';
        this.snackbar.open('Error al cambiar el estado', 'Cerrar', { duration: 4000 });
      },
    });
  }
}
