import { Component, OnInit, signal, inject, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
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

import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { AuthService } from '../../../../core/services/auth.service';
import { DocenteService } from '../../services/docente.service';
import { Docente } from '../../models/docente.model';
import { DocenteFormComponent } from '../docente-form/docente-form';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { nombreCompleto, coincideNombre } from '../../../../core/utils/nombre-utils';
import { sortItems, SortDir } from '../../../../core/utils/sort-utils';
import { RolesService } from '../../../roles/services/roles.service';
import { RolResponse } from '../../../roles/models/roles.model';
import { AsignarCredencialesDialog } from '../../../usuarios/dialogs/asignar-credenciales-dialog';
import { PersonaCombinada } from '../../../usuarios/models/usuarios.model';

@Component({
  selector: 'app-docente-list',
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
  ],
  templateUrl: './docente-list.html',
  styleUrl: './docente-list.css'
})
export class DocenteListComponent implements OnInit {
  private service = inject(DocenteService);
  private rolesService = inject(RolesService);
  private dialog = inject(MatDialog);
  private snackbar = inject(MatSnackBar);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private navBack = inject(NavigationBackService);
  private auth = inject(AuthService);

  canCrear = computed(() => this.auth.hasPermiso('docentes.crear'));
  canEditar = computed(() => this.auth.hasPermiso('docentes.editar'));
  nombreCompleto = nombreCompleto;

  roles = signal<RolResponse[]>([]);
  listaTotal = signal<Docente[]>([]);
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

  totalDocentes = computed(() => this.listaTotal().length);
  totalActivos = computed(() => this.listaTotal().filter(d => d.estado === 'activo').length);

  columnas: string[] = ['numero', 'nombre', 'ci', 'expedido', 'correo', 'grado', 'titulo', 'estado', 'acciones'];

  ngOnInit(): void {
    this.cargarDatos();
    this.rolesService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => this.roles.set(data),
      error: () => this.snackbar.open('Error al cargar roles', 'Cerrar', { duration: 4000 }),
    });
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

  private valorDeOrden(d: Docente, col: string): unknown {
    switch (col) {
      case 'nombre': return `${d.apellido} ${d.nombre}`;
      case 'ci': return `${d.ci} ${d.expedido ?? ''}`;
      case 'correo': return d.correo;
      case 'grado': return d.grado;
      case 'titulo': return d.titulo;
      case 'estado': return d.estado;
      default: return d.id_docente;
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

  irADetalle(id: number): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/docentes', id]);
  }

  abrirFormulario(docente?: Docente): void {
    const ref = this.dialog.open(DocenteFormComponent, {
      width: '820px',
      maxWidth: '95vw',
      data: docente ?? null,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(r => {
      if (r) this.cargarDatos();
    });
  }

  asignarCredenciales(docente: Docente, event: Event): void {
    event.stopPropagation();
    const persona: PersonaCombinada = {
      tipo: 'docente',
      id_persona: docente.id_persona,
      ci: docente.ci,
      pasaporte: null,
      correo: docente.correo,
      nombre: docente.nombre,
      apellido: docente.apellido,
      celular: docente.celular,
      cargo: null,
      grado: docente.grado,
      titulo: docente.titulo,
      estado: docente.estado,
      id_usuario: docente.id_usuario,
      email_login: null,
      activo: null,
      roles: [],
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

  confirmarCancelar(docente: Docente, event: Event): void {
    event.stopPropagation();
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: 'Confirmar',
        mensaje: `¿Está seguro de que desea dar de baja a "${docente.nombre} ${docente.apellido}"?`
      }
    });

    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado: boolean) => {
      if (confirmado) {
        this.ejecutarCancelar(docente);
      }
    });
  }

  private ejecutarCancelar(docente: Docente): void {
    this.service.cancelar(docente.id_docente).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.snackbar.open(`Docente "${docente.nombre} ${docente.apellido}" dado de baja`, 'OK', { duration: 3000 });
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
