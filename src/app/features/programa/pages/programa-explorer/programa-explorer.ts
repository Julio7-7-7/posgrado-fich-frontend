import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { ProgramaService } from '../../services/programa.service';
import { Programa } from '../../models/programa.model';
import { ProgramaFormComponent } from '../programa-form/programa-form';
import { ProgramaVersionService } from '../../../programa-version/services/programa-version.service';
import { ProgramaVersion } from '../../../programa-version/models/programa-version.model';
import { ProgramaVersionFormComponent } from '../../../programa-version/pages/programa-version-form/programa-version-form';
import { AuthService } from '../../../../core/services/auth.service';
import { mediaUrl } from '../../../../core/services/media.service';

@Component({
  selector: 'app-programa-explorer',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatCardModule,
    MatDialogModule,
    MatSlideToggleModule,
  ],
  templateUrl: './programa-explorer.html',
  styleUrl: './programa-explorer.css',
})
export class ProgramaExplorerComponent implements OnInit {
  private programaService = inject(ProgramaService);
  private versionService = inject(ProgramaVersionService);
  private auth = inject(AuthService);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  get canCrear(): boolean {
    return this.auth.hasPermiso('programas.crear');
  }

  get canEditar(): boolean {
    return this.auth.hasPermiso('programas.editar');
  }

  listaTotal = signal<Programa[]>([]);
  terminoBusqueda = signal('');
  isLoading = signal(true);
  error = signal<string | null>(null);
  showInactivos = signal(false);
  versiones = signal<ProgramaVersion[]>([]);

  listaActivos = computed(() =>
    this.listaTotal()
      .filter(p => p.estado === 'activo' && p.nombre_programa.toLowerCase().includes(this.terminoBusqueda().toLowerCase()))
      .sort((a, b) => a.nombre_programa.localeCompare(b.nombre_programa)),
  );

  listaInactivos = computed(() =>
    this.listaTotal()
      .filter(p => p.estado === 'inactivo' && p.nombre_programa.toLowerCase().includes(this.terminoBusqueda().toLowerCase()))
      .sort((a, b) => a.nombre_programa.localeCompare(b.nombre_programa)),
  );

  totalProgramas = computed(() => this.listaTotal().length);

  totalVersiones = computed(() => this.versiones().length);

  totalEdiciones = computed(() =>
    this.versiones().reduce((acc, v) => acc + (v.ediciones_total ?? 0), 0),
  );

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.programaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.listaTotal.set(data);
        this.precargarVersiones();
      },
      error: () => {
        this.error.set('No se pudo establecer conexión con el servidor.');
        this.isLoading.set(false);
        this.snackbar.open('Error al sincronizar datos', 'Cerrar', { duration: 4000 });
      },
    });
  }

  private precargarVersiones(): void {
    this.versionService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: vers => {
        this.versiones.set(vers);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  abrirFormulario(programa?: Programa): void {
    const ref = this.dialog.open(ProgramaFormComponent, {
      width: '640px',
      data: programa ?? null,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  editarPrograma(programa: Programa): void {
    this.abrirFormulario(programa);
  }

  irADetalle(programa: Programa): void {
    this.router.navigate(['/programas', programa.id_programa]);
  }

  versionesDe(programaId: number): number {
    return this.versiones().filter(v => v.id_programa === programaId).length;
  }

  edicionesDe(programaId: number): number {
    return this.versiones()
      .filter(v => v.id_programa === programaId)
      .reduce((acc, v) => acc + (v.ediciones_total ?? 0), 0);
  }

  nuevaVersion(programa: Programa): void {
    const ref = this.dialog.open(ProgramaVersionFormComponent, {
      width: '640px',
      data: { id_programa: programa.id_programa, version: null },
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.precargarVersiones();
    });
  }

  toggleEstado(programa: Programa): void {
    const esActivoOriginal = programa.estado === 'activo';
    const nuevoEstado: 'activo' | 'inactivo' = esActivoOriginal ? 'inactivo' : 'activo';
    this.programaService.update(programa.id_programa, { estado: nuevoEstado })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (actualizado: Programa) => {
          this.listaTotal.update(lista =>
            lista.map(p => (p.id_programa === actualizado.id_programa ? actualizado : p)),
          );
          this.snackbar.open(
            esActivoOriginal ? 'Programa desactivado con éxito' : 'Programa activado con éxito',
            'OK',
            { duration: 3000 },
          );
        },
        error: () => {
          this.snackbar.open('Error al actualizar el estado del programa', 'Cerrar', { duration: 4000 });
        },
      });
  }

  getFotoUrl(foto: string | null): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }
}