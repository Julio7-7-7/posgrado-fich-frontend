import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RolesService } from '../../services/roles.service';
import { AuthService } from '../../../../core/services/auth.service';
import { RolResponse, PermisoResponse } from '../../models/roles.model';
import { PermisoGroup, agruparPermisos } from '../../utils/permiso-grupos';

@Component({
  selector: 'app-rol-permiso-matriz',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule, MatCheckboxModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule,
  ],
  templateUrl: './rol-permiso-matriz.html',
  styleUrl: './rol-permiso-matriz.css',
})
export class RolPermisoMatrizComponent implements OnInit {
  private service = inject(RolesService);
  private auth = inject(AuthService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  canGestionar = computed(() => this.auth.hasPermiso('roles.gestionar'));

  roles = signal<RolResponse[]>([]);
  grupos = signal<PermisoGroup[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);
  celdaGuardando = signal<string | null>(null);

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);
    forkJoin({
      roles: this.service.getAll(),
      permisos: this.service.getAllPermisos(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ roles, permisos }) => {
        this.roles.set(roles.filter(r => r.estado === 'activo'));
        this.grupos.set(agruparPermisos(permisos));
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar la matriz de permisos');
        this.isLoading.set(false);
      },
    });
  }

  estaMarcado(rol: RolResponse, permiso: PermisoResponse): boolean {
    return rol.permisos.some(p => p.id_permiso === permiso.id_permiso);
  }

  estaGuardando(rol: RolResponse, permiso: PermisoResponse): boolean {
    return this.celdaGuardando() === this.claveCelda(rol, permiso);
  }

  private claveCelda(rol: RolResponse, permiso: PermisoResponse): string {
    return `${rol.id_rol}-${permiso.id_permiso}`;
  }

  toggle(rol: RolResponse, permiso: PermisoResponse): void {
    if (!this.canGestionar() || this.estaGuardando(rol, permiso)) return;

    const permisosOriginales = rol.permisos;
    const marcadoActual = this.estaMarcado(rol, permiso);
    const nuevosPermisos = marcadoActual
      ? rol.permisos.filter(p => p.id_permiso !== permiso.id_permiso)
      : [...rol.permisos, permiso];

    this.actualizarRolLocal(rol.id_rol, nuevosPermisos);
    this.celdaGuardando.set(this.claveCelda(rol, permiso));

    this.service.update(rol.id_rol, { permisos: nuevosPermisos.map(p => p.id_permiso) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: actualizado => {
          this.celdaGuardando.set(null);
          this.roles.update(lista => lista.map(r => r.id_rol === actualizado.id_rol ? actualizado : r));
          if (actualizado.advertencias?.length) {
            this.snackbar.open(`Guardado, con avisos: ${actualizado.advertencias.join(' · ')}`, 'Cerrar', { duration: 6000 });
          }
        },
        error: err => {
          this.celdaGuardando.set(null);
          this.actualizarRolLocal(rol.id_rol, permisosOriginales);
          this.snackbar.open(err.error?.detail || 'Error al actualizar el permiso', 'Cerrar', { duration: 4000 });
        },
      });
  }

  private actualizarRolLocal(idRol: number, permisos: PermisoResponse[]): void {
    this.roles.update(lista => lista.map(r => r.id_rol === idRol ? { ...r, permisos } : r));
  }
}
