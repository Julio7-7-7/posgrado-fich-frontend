import { Component, OnInit, signal, computed, inject, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { UsuariosService } from '../../services/usuarios.service';
import { RolesService } from '../../../roles/services/roles.service';
import { PersonaCombinada, UserAdminResponse, TipoPersona } from '../../models/usuarios.model';
import { RolResponse } from '../../../roles/models/roles.model';
import { RolesChangeDialog } from '../../dialogs/roles-change-dialog';
import { UsuarioEditDialog } from '../../dialogs/usuario-edit-dialog';
import { AsignarCredencialesDialog } from '../../dialogs/asignar-credenciales-dialog';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { AuthService } from '../../../../core/services/auth.service';

type FiltroCuenta = 'todos' | 'con' | 'sin';
type FiltroEstado = 'todos' | 'activos' | 'inactivos';
type FiltroTipo = 'todos' | TipoPersona;

@Component({
  selector: 'app-usuarios-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule, MatIconModule, MatTooltipModule, MatTableModule,
    MatProgressSpinnerModule, MatSlideToggleModule,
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
  private auth = inject(AuthService);
  private destroyRef = inject(DestroyRef);

  canGestionar = computed(() => this.auth.hasPermiso('usuarios.gestionar'));

  personas = signal<PersonaCombinada[]>([]);
  roles = signal<RolResponse[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);

  page = signal(1);
  totalPages = signal(1);
  total = signal(0);
  perPage = 20;

  termino = signal('');
  filtroCuenta = signal<FiltroCuenta>('todos');
  filtroEstado = signal<FiltroEstado>('todos');
  filtroTipo = signal<FiltroTipo>('todos');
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

  contadorSinCuenta = signal(0);
  contadorConCuenta = signal(0);
  contadorActivos = signal(0);
  contadorInactivos = signal(0);

  totalPersonas = computed(() => this.contadorConCuenta() + this.contadorSinCuenta());

  columnas: string[] = ['numero', 'persona', 'tipo', 'contacto', 'roles', 'estado', 'acciones'];

  openFiltro = signal<'cuenta' | 'estado' | 'tipo' | null>(null);

  toggleFiltroPanel(key: 'cuenta' | 'estado' | 'tipo', event: MouseEvent): void {
    event.stopPropagation();
    this.openFiltro.set(this.openFiltro() === key ? null : key);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.openFiltro.set(null);
  }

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

  tieneFiltros(): boolean {
    return !!this.termino() || this.filtroCuenta() !== 'todos'
      || this.filtroEstado() !== 'todos' || this.filtroTipo() !== 'todos';
  }

  limpiarFiltros(): void {
    this.termino.set('');
    this.filtroCuenta.set('todos');
    this.filtroEstado.set('todos');
    this.filtroTipo.set('todos');
    this.page.set(1);
    this.cargarDatos();
  }

  setFiltroCuenta(f: FiltroCuenta): void {
    this.openFiltro.set(null);
    if (this.filtroCuenta() === f) return;
    this.filtroCuenta.set(f);
    if (f !== 'con') this.filtroEstado.set('todos');
    this.page.set(1);
    this.cargarDatos();
  }

  setFiltroEstado(f: FiltroEstado): void {
    this.openFiltro.set(null);
    if (this.filtroEstado() === f) return;
    this.filtroEstado.set(f);
    if (f !== 'todos') this.filtroCuenta.set('con');
    this.page.set(1);
    this.cargarDatos();
  }

  setFiltroTipo(f: FiltroTipo): void {
    this.openFiltro.set(null);
    if (this.filtroTipo() === f) return;
    this.filtroTipo.set(f);
    this.page.set(1);
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);
    const conCuenta = this.filtroCuenta();
    const estado = this.filtroEstado();
    const tipo = this.filtroTipo();
    this.service.getPersonas(
      this.page(),
      this.perPage,
      this.termino(),
      tipo === 'todos' ? null : tipo,
      conCuenta === 'todos' ? null : (conCuenta === 'con' ? 'si' : 'no'),
      estado === 'todos' ? null : (estado === 'activos' ? 'si' : 'no'),
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.personas.set(data.items);
        this.totalPages.set(data.pages);
        this.total.set(data.total);
        this.isLoading.set(false);
        this.cargarContadores();
      },
      error: () => { this.error.set('Error al cargar personas'); this.isLoading.set(false); },
    });
  }

  private cargarContadores(): void {
    const onError = () => this.snackbar.open('Error al cargar contadores', 'Cerrar', { duration: 4000 });
    this.service.getPersonas(1, 1, '', null, 'no')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: data => this.contadorSinCuenta.set(data.total), error: onError });
    this.service.getPersonas(1, 1, '', null, 'si')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: data => this.contadorConCuenta.set(data.total), error: onError });
    this.service.getPersonas(1, 1, '', null, 'si', 'si')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: data => this.contadorActivos.set(data.total), error: onError });
    this.service.getPersonas(1, 1, '', null, 'si', 'no')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: data => this.contadorInactivos.set(data.total), error: onError });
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

  asignarCredenciales(p: PersonaCombinada): void {
    const dialogRef = this.dialog.open(AsignarCredencialesDialog, {
      width: '520px',
      maxWidth: 'calc(100vw - 32px)',
      data: { persona: p, opciones: this.roles() },
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      this.cargarDatos();
      if (result) {
        this.snackbar.open('Cuenta creada. Credenciales entregadas.', 'Cerrar', { duration: 4000 });
      }
    });
  }

  private cargarUsuarioCompleto(id: number): Promise<UserAdminResponse | null> {
    return new Promise(resolve => {
      this.service.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: u => resolve(u),
        error: () => { resolve(null); this.snackbar.open('No se pudo cargar el usuario', 'Cerrar', { duration: 3000 }); },
      });
    });
  }

  async editarUsuario(p: PersonaCombinada): Promise<void> {
    if (!p.id_usuario) return;
    const u = await this.cargarUsuarioCompleto(p.id_usuario);
    if (!u) return;
    const dialogRef = this.dialog.open(UsuarioEditDialog, {
      width: '640px',
      data: { usuario: u },
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.cargarDatos();
    });
  }

  async cambiarRoles(p: PersonaCombinada): Promise<void> {
    if (!p.id_usuario) return;
    const u = await this.cargarUsuarioCompleto(p.id_usuario);
    if (!u) return;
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

  toggleActivo(event: MatSlideToggleChange, p: PersonaCombinada): void {
    if (!p.id_usuario) return;
    const activoOriginal = !!p.activo;
    const msg = activoOriginal ? 'desactivar' : 'activar';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: { titulo: 'Confirmar', mensaje: `¿${msg} la cuenta de "${this.nombrePersona(p)}"?` },
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (!result) {
        event.source.checked = activoOriginal;
        return;
      }
      this.service.toggleActive(p.id_usuario!)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.snackbar.open(`Cuenta ${msg}da`, 'Cerrar', { duration: 3000 });
            this.cargarDatos();
          },
          error: err => {
            event.source.checked = activoOriginal;
            this.snackbar.open(err.error?.detail || 'Error', 'Cerrar', { duration: 4000 });
          },
        });
    });
  }

  nombrePersona(p: PersonaCombinada): string {
    return [p.apellido, p.nombre].filter(Boolean).join(' ');
  }

  iniciales(p: PersonaCombinada): string {
    const nombre = this.nombrePersona(p);
    if (!nombre) return '?';
    const parts = nombre.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    const a = parts[0][0];
    const b = parts.length > 1 ? parts[parts.length - 1][0] : (parts[0][1] ?? '');
    return (a + b).toUpperCase();
  }

  perfilClase(p: PersonaCombinada): string {
    const t = p.tipo;
    if (t === 'alumno') return 'av-alumno';
    if (t === 'docente') return 'av-docente';
    if (t === 'administrativo') return 'av-admin';
    return 'av-sin';
  }

  perfilLabel(p: PersonaCombinada): string {
    const t = p.tipo;
    if (t === 'alumno') return 'Alumno';
    if (t === 'docente') return 'Docente';
    if (t === 'administrativo') return 'Administrativo';
    return 'Persona';
  }

  detalleExtra(p: PersonaCombinada): string | null {
    if (p.tipo === 'administrativo' && p.cargo) return p.cargo;
    if (p.tipo === 'docente' && p.grado) return p.grado;
    if (p.tipo === 'alumno' && p.pasaporte) return `Pasaporte ${p.pasaporte}`;
    return null;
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
}