import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { AlumnosAdminService } from '../../services/alumnos-admin.service';
import { AlumnoAdmin } from '../../models/alumnos-admin.model';
import { AlumnoAdminFormComponent } from '../alumno-admin-form/alumno-admin-form';
import { sortItems, SortDir } from '../../../../core/utils/sort-utils';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { AuthService } from '../../../../core/services/auth.service';
import { nombreCompleto, coincideNombre } from '../../../../core/utils/nombre-utils';

@Component({
  selector: 'app-alumnos-admin-list',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatButtonModule, MatIconModule, MatTooltipModule,
    MatProgressSpinnerModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatTableModule, MatPaginatorModule, MatDialogModule,
  ],
  templateUrl: './alumnos-admin-list.html',
  styleUrl: './alumnos-admin-list.css',
})
export class AlumnosAdminListComponent implements OnInit {
  private service = inject(AlumnosAdminService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private navBack = inject(NavigationBackService);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);

  nombreCompleto = nombreCompleto;

  canCrear = computed(() => this.auth.hasPermiso('alumnos.crear'));
  canEditar = computed(() => this.auth.hasPermiso('alumnos.editar'));

  alumnos = signal<AlumnoAdmin[]>([]);
  filteredAlumnos = signal<AlumnoAdmin[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);
  searchText = signal('');
  filterAnio: number | null = null;
  filterSemestre: number | null = null;
  aniosDisponibles = signal<number[]>([]);
  pageIndex = signal(0);
  pageSize = signal(20);

  sortKey = signal<string | null>(null);
  sortDir = signal<SortDir>('asc');

  columnas: string[] = ['numero', 'alumno', 'ci', 'registro', 'genero', 'ingreso', 'celular', 'acciones'];

  totalAlumnos = computed(() => this.alumnos().length);
  totalConRegistro = computed(() => this.alumnos().filter(a => a.numero_registro).length);

  sortedAlumnos = computed(() => {
    const key = this.sortKey();
    if (!key) return this.filteredAlumnos();
    return sortItems(this.filteredAlumnos(), a => this.valorDeOrden(a, key), this.sortDir());
  });

  paginatedAlumnos = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.sortedAlumnos().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);
    this.service.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.alumnos.set(data);
        this.isLoading.set(false);
        this.extraerAnios(data);
        this.filtrar();
      },
      error: () => {
        this.error.set('Error al cargar alumnos');
        this.isLoading.set(false);
      },
    });
  }

  private extraerAnios(data: AlumnoAdmin[]): void {
    const currentYear = new Date().getFullYear();
    const years: number[] = [];
    for (let y = currentYear; y >= currentYear - 5; y--) {
      years.push(y);
    }
    this.aniosDisponibles.set(years);
  }

  onPeriodoChange(): void {
    this.pageIndex.set(0);
    if (this.filterAnio) {
      this.service.getByPeriodo(this.filterAnio, this.filterSemestre ?? undefined)
        .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: data => {
            this.alumnos.set(data);
            this.filtrar();
          },
        });
    } else {
      this.service.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: data => {
          this.alumnos.set(data);
          this.filtrar();
        },
      });
    }
  }

  filtrar(): void {
    const term = this.searchText().toLowerCase().trim();
    if (!term) {
      this.filteredAlumnos.set(this.alumnos());
      return;
    }
    this.filteredAlumnos.set(
      this.alumnos().filter(a =>
        coincideNombre(a, this.searchText()) ||
        (a.ci && a.ci.toLowerCase().includes(term)) ||
        (a.celular && a.celular.toLowerCase().includes(term)) ||
        (a.numero_registro && a.numero_registro.toLowerCase().includes(term)) ||
        a.correo.toLowerCase().includes(term)
      )
    );
  }

  onSearch(value: string): void {
    this.searchText.set(value);
    this.pageIndex.set(0);
    this.filtrar();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  private valorDeOrden(a: AlumnoAdmin, col: string): unknown {
    switch (col) {
      case 'nombre': return `${a.apellido} ${a.nombre}`;
      case 'ci': return a.ci || a.pasaporte || '';
      case 'registro': return a.numero_registro || '';
      case 'genero': return a.genero || '';
      case 'ingreso': return a.created_at;
      case 'celular': return a.celular || '';
      default: return '';
    }
  }

  ordenarPor(col: string): void {
    this.pageIndex.set(0);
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

  irASituacion(a: AlumnoAdmin): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/estudiantes', a.id_alumno, 'situacion']);
  }

  abrirFormulario(alumno?: AlumnoAdmin): void {
    const ref = this.dialog.open(AlumnoAdminFormComponent, {
      width: '820px',
      maxWidth: '95vw',
      data: alumno ?? null,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(r => {
      if (r) this.cargarDatos();
    });
  }

  formatoFecha(iso: string): string {
    const d = new Date(iso);
    return isNaN(d.getTime())
      ? '—'
      : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }

  generoClase(genero: string | null): string {
    if (genero === 'femenino') return 'femenino';
    if (genero === 'masculino') return 'masculino';
    return '';
  }
}