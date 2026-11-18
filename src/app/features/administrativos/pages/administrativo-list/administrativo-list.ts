import { Component, OnInit, signal, inject, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { AuthService } from '../../../../core/services/auth.service';
import { AdministrativoService } from '../../services/administrativo.service';
import { Administrativo } from '../../models/administrativo.model';
import { AdministrativoFormComponent } from '../administrativo-form/administrativo-form';
import { nombreCompleto, coincideNombre } from '../../../../core/utils/nombre-utils';
import { sortItems, SortDir } from '../../../../core/utils/sort-utils';
import { RolesService } from '../../../roles/services/roles.service';
import { RolResponse } from '../../../roles/models/roles.model';
import { AsignarCredencialesDialog } from '../../../usuarios/dialogs/asignar-credenciales-dialog';
import { PersonaCombinada } from '../../../usuarios/models/usuarios.model';

@Component({
  selector: 'app-administrativo-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule,
    MatSlideToggleModule,
  ],
  templateUrl: './administrativo-list.html',
  styleUrl: './administrativo-list.css'
})
export class AdministrativoListComponent implements OnInit {
  private service = inject(AdministrativoService);
  private rolesService = inject(RolesService);
  private dialog = inject(MatDialog);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);

  canCrear = computed(() => this.auth.hasPermiso('administrativos.crear'));
  canEditar = computed(() => this.auth.hasPermiso('administrativos.editar'));
  nombreCompleto = nombreCompleto;

  roles = signal<RolResponse[]>([]);
  listaTotal = signal<Administrativo[]>([]);
  terminoBusqueda = signal('');
  isLoading = signal(true);
  error = signal<string | null>(null);
  sortKey = signal<string | null>(null);
  sortDir = signal<SortDir>('asc');
  showInactivos = signal(false);
  pageIndex = signal(0);
  pageSize = signal(20);

  listaActivos = computed(() => this.filtrarYOrdenar('activo'));
  listaInactivos = computed(() => this.filtrarYOrdenar('inactivo'));
  paginatedActivos = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.listaActivos().slice(start, start + this.pageSize());
  });

  totalAdministrativos = computed(() => this.listaTotal().length);
  totalActivos = computed(() => this.listaTotal().filter(a => a.estado === 'activo').length);

  columnas: string[] = ['numero', 'nombre', 'ci', 'cargo', 'correo', 'estado', 'acciones'];

  ngOnInit(): void {
    this.cargarDatos();
    this.rolesService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(data => this.roles.set(data));
  }

  private filtrarYOrdenar(estado: string) {
    const busqueda = this.terminoBusqueda().toLowerCase();
    const key = this.sortKey();

    const resultado = this.listaTotal().filter(item =>
      item.estado === estado &&
      (coincideNombre(item, this.terminoBusqueda()) ||
       item.ci.toLowerCase().includes(busqueda) ||
       (item.celular ?? '').toLowerCase().includes(busqueda))
    );

    if (!key) return resultado;
    return sortItems(resultado, a => this.valorDeOrden(a, key), this.sortDir());
  }

  private valorDeOrden(a: Administrativo, col: string): unknown {
    switch (col) {
      case 'nombre': return `${a.apellido} ${a.nombre}`;
      case 'ci': return a.ci;
      case 'cargo': return a.cargo ?? '';
      case 'correo': return a.correo;
      case 'estado': return a.estado;
      default: return a.id_administrativo;
    }
  }

  ordenarPor(col: string): void {
    if (this.sortKey() === col) {
      this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortKey.set(col);
      this.sortDir.set('asc');
    }
  }

  sortIcon(col: string): string {
    if (this.sortKey() !== col) return 'swap_vert';
    return this.sortDir() === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  sortClase(col: string): string {
    return this.sortKey() === col ? `sorted ${this.sortDir()}` : '';
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.pageIndex.set(0);

    this.service.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.listaTotal.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error al cargar datos:', err);
        this.error.set('No se pudo establecer conexión con el servidor.');
        this.isLoading.set(false);
        this.snackbar.open('Error al sincronizar datos', 'Cerrar', { duration: 4000 });
      }
    });
  }

  abrirFormulario(admin?: Administrativo): void {
    const ref = this.dialog.open(AdministrativoFormComponent, {
      width: '820px',
      maxWidth: '95vw',
      data: admin ?? null,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(r => {
      if (r) this.cargarDatos();
    });
  }

  asignarCredenciales(admin: Administrativo, event: Event): void {
    event.stopPropagation();
    const persona: PersonaCombinada = {
      tipo: 'administrativo',
      id_persona: admin.id_persona,
      ci: admin.ci,
      pasaporte: null,
      correo: admin.correo,
      nombre: admin.nombre,
      apellido: admin.apellido,
      celular: admin.celular,
      cargo: admin.cargo,
      grado: null,
      titulo: null,
      estado: admin.estado,
      id_usuario: admin.id_usuario,
      email_login: null,
      activo: null,
      roles: admin.roles,
    };
    const dialogRef = this.dialog.open(AsignarCredencialesDialog, {
      width: '520px',
      maxWidth: 'calc(100vw - 32px)',
      data: { persona, opciones: this.roles() },
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) {
        this.cargarDatos();
        this.snackbar.open('Cuenta creada. Credenciales entregadas.', 'Cerrar', { duration: 4000 });
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  confirmarCambioEstado(admin: Administrativo): void {
    const esBaja = admin.estado === 'activo';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: esBaja ? 'Dar de baja' : 'Reactivar',
        mensaje: esBaja
          ? `¿Está seguro de que desea dar de baja a "${admin.nombre} ${admin.apellido}"?`
          : `¿Desea reactivar a "${admin.nombre} ${admin.apellido}"?`
      }
    });

    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado: boolean) => {
      if (confirmado) {
        this.ejecutarCambioEstado(admin);
      }
    });
  }

  private ejecutarCambioEstado(admin: Administrativo): void {
    this.service.cambiarEstado(admin.id_administrativo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.snackbar.open(
          admin.estado === 'activo'
            ? `Administrativo "${admin.nombre} ${admin.apellido}" dado de baja`
            : `Administrativo "${admin.nombre} ${admin.apellido}" reactivado`,
          'OK', { duration: 3000 }
        );
        this.cargarDatos();
      },
      error: (err) => {
        console.error(err);
        this.snackbar.open(
          err.error?.detail || 'Error al cambiar estado',
          'Cerrar',
          { duration: 4000 }
        );
      }
    });
  }
}