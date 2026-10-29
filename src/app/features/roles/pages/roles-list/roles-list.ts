import { Component, OnInit, computed, signal, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { AuthService } from '../../../../core/services/auth.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { RolesService } from '../../services/roles.service';
import { RolResponse } from '../../models/roles.model';
import { RolFormComponent } from '../rol-form/rol-form';
import { RolPermisoMatrizComponent } from '../rol-permiso-matriz/rol-permiso-matriz';

@Component({
  selector: 'app-roles-list',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule, MatIconModule, MatTooltipModule, MatTableModule,
    MatProgressSpinnerModule, MatSlideToggleModule, MatSnackBarModule,
    MatDialogModule, MatButtonToggleModule,
    RolPermisoMatrizComponent,
  ],
  templateUrl: './roles-list.html',
  styleUrl: './roles-list.css',
})
export class RolesListComponent implements OnInit {
  private service = inject(RolesService);
  private dialog = inject(MatDialog);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);

  canGestionar = computed(() => this.auth.hasPermiso('roles.gestionar'));

  listaTotal = signal<RolResponse[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);
  showInactivos = signal(false);
  vista = signal<'lista' | 'matriz'>('lista');

  roles = computed(() => this.listaTotal().filter(r => r.estado === 'activo'));
  rolesInactivos = computed(() => this.listaTotal().filter(r => r.estado === 'inactivo'));

  totalRoles = computed(() => this.listaTotal().length);
  totalActivos = computed(() => this.roles().length);

  columnas: string[] = ['numero', 'nombre', 'descripcion', 'permisos', 'estado'];

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.service.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => { this.listaTotal.set(data); this.isLoading.set(false); },
      error: () => {
        this.error.set('Error al cargar roles');
        this.isLoading.set(false);
      },
    });
  }

  abrirFormulario(rol?: RolResponse): void {
    const dialogRef = this.dialog.open(RolFormComponent, {
      width: '700px',
      data: rol ?? null,
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  toggleEstado(event: MatSlideToggleChange, rol: RolResponse): void {
    const esActivoOriginal = rol.estado === 'activo';
    const accion = esActivoOriginal ? 'desactivar' : 'reactivar';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: 'Confirmar cambio de estado',
        mensaje: `¿Está seguro de que desea ${accion} el rol "${rol.nombre}"?`,
      },
    });

    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado: boolean) => {
      if (confirmado) {
        this.ejecutarCambioEstado(rol, esActivoOriginal);
      } else {
        event.source.checked = esActivoOriginal;
      }
    });
  }

  private ejecutarCambioEstado(rol: RolResponse, esActivoAnterior: boolean): void {
    const nuevoEstado = esActivoAnterior ? 'inactivo' : 'activo';

    this.service.cambiarEstado(rol.id_rol, nuevoEstado).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado: RolResponse) => {
        this.listaTotal.update(lista => lista.map(r => r.id_rol === rol.id_rol ? actualizado : r));
        this.snackbar.open(
          `Rol "${rol.nombre}" ${nuevoEstado === 'activo' ? 'activado' : 'desactivado'} con éxito`,
          'OK',
          { duration: 3000 },
        );
      },
      error: () => {
        this.snackbar.open('Error crítico: no se pudo actualizar el estado', 'Cerrar', { duration: 4000 });
        this.cargarDatos();
      },
    });
  }
}
