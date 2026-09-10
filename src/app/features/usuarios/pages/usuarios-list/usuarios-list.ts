import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { UsuariosService } from '../../services/usuarios.service';
import { RolesService } from '../../../roles/services/roles.service';
import { UserAdminResponse } from '../../models/usuarios.model';
import { RolResponse } from '../../../roles/models/roles.model';
import { RolesChangeDialog } from '../../dialogs/roles-change-dialog';
import { UsuarioEditDialog } from '../../dialogs/usuario-edit-dialog';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-usuarios-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule, MatIconModule, MatTooltipModule,
    MatProgressSpinnerModule,
    MatSnackBarModule, MatDialogModule,
    MatFormFieldModule, MatInputModule,
  ],
  templateUrl: './usuarios-list.html',
  styleUrl: './usuarios-list.css',
})
export class UsuariosListComponent implements OnInit {
  private service = inject(UsuariosService);
  private rolesService = inject(RolesService);
  private dialog = inject(MatDialog);
  private snackbar = inject(MatSnackBar);
  private router = inject(Router);
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  canGestionar = computed(() => this.auth.hasPermiso('usuarios.gestionar'));

  usuarios = signal<UserAdminResponse[]>([]);
  roles = signal<RolResponse[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);

  page = signal(1);
  totalPages = signal(1);
  total = signal(0);
  perPage = 20;

  termino = signal('');
  private busqueda$ = new Subject<string>();

  pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
    const start = Math.max(1, current - 2);
    const end = Math.min(total, start + 4);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  });

  rangeEnd = computed(() => Math.min(this.page() * this.perPage, this.total()));

  ngOnInit(): void {
    this.busqueda$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(() => {
      this.page.set(1);
      this.cargarDatos();
    });
    this.cargarDatos();
    this.rolesService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => this.roles.set(data),
      error: () => this.snackbar.open('Error al cargar roles', 'Cerrar', { duration: 3000 }),
    });
  }

  onBuscar(term: string): void {
    this.termino.set(term);
    this.busqueda$.next(term);
  }

  limpiarBusqueda(): void {
    this.termino.set('');
    this.busqueda$.next('');
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.service.getAll(this.page(), this.perPage, this.termino()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.usuarios.set(data.items);
        this.totalPages.set(data.pages);
        this.total.set(data.total);
        this.isLoading.set(false);
      },
      error: () => { this.error.set('Error al cargar usuarios'); this.isLoading.set(false); },
    });
  }

  paginaAnterior(): void {
    if (this.page() > 1) {
      this.page.update(p => p - 1);
      this.cargarDatos();
    }
  }

  paginaSiguiente(): void {
    if (this.page() < this.totalPages()) {
      this.page.update(p => p + 1);
      this.cargarDatos();
    }
  }

  irAPagina(n: number): void {
    this.page.set(n);
    this.cargarDatos();
  }

  abrirFormulario(): void {
    this.router.navigate(['/usuarios/nuevo']);
  }

  editarUsuario(u: UserAdminResponse): void {
    const dialogRef = this.dialog.open(UsuarioEditDialog, {
      width: '640px',
      data: { usuario: u },
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  cambiarRoles(u: UserAdminResponse): void {
    const dialogRef = this.dialog.open(RolesChangeDialog, {
      width: '400px',
      data: { email: u.email, rolesActuales: u.id_roles, opciones: this.roles() },
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (!result) return;
      this.service.updateRoles(u.id_usuario, { roles: result })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.snackbar.open('Roles actualizados', 'Cerrar', { duration: 3000 });
            this.cargarDatos();
          },
          error: err => this.snackbar.open(err.error?.detail || 'Error', 'Cerrar', { duration: 4000 }),
        });
    });
  }

  toggleActivo(u: UserAdminResponse): void {
    const msg = u.activo ? 'desactivar' : 'activar';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: { titulo: 'Confirmar', mensaje: `¿${msg} al usuario "${u.email}"?` },
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (!result) return;
      this.service.toggleActive(u.id_usuario)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.snackbar.open(`Usuario ${msg}do`, 'Cerrar', { duration: 3000 });
            this.cargarDatos();
          },
          error: err => this.snackbar.open(err.error?.detail || 'Error', 'Cerrar', { duration: 4000 }),
        });
    });
  }

  nombrePrincipal(u: UserAdminResponse): string {
    if (u.apellido || u.nombre) {
      return [u.apellido, u.nombre].filter(Boolean).join(' ');
    }
    return u.perfiles[0]?.nombre ?? '';
  }

  iniciales(u: UserAdminResponse): string {
    const nombre = this.nombrePrincipal(u);
    if (!nombre) return '?';
    const parts = nombre.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    const a = parts[0][0];
    const b = parts.length > 1 ? parts[parts.length - 1][0] : (parts[0][1] ?? '');
    return (a + b).toUpperCase();
  }

  perfilClase(u: UserAdminResponse): string {
    const t = u.perfiles[0]?.type;
    if (t === 'alumno') return 'av-alumno';
    if (t === 'docente') return 'av-docente';
    if (t === 'administrativo') return 'av-admin';
    return 'av-sin';
  }

  perfilLabel(u: UserAdminResponse): string {
    const t = u.perfiles[0]?.type;
    if (t === 'alumno') return 'Alumno';
    if (t === 'docente') return 'Docente';
    if (t === 'administrativo') return 'Administrativo';
    return 'Sin perfil';
  }

  rolClase(rol: string): string {
    if (rol === 'alumno') return 'rol-alumno';
    if (rol === 'docente') return 'rol-docente';
    if (rol.startsWith('adm_')) return 'rol-admin';
    return 'rol-otro';
  }

  rolLabel(rol: string): string {
    return rol.startsWith('adm_') ? rol.slice(4) : rol;
  }

  fechaAlta(iso: string): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}
