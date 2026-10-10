import { Component, OnInit, OnDestroy, signal, inject, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { ContratacionService } from '../../services/contratacion.service';
import { ContratacionDocente } from '../../models/contratacion.model';
import { ContratacionCreateComponent } from '../contratacion-create/contratacion-create';
import { ProgramaService } from '../../../programa/services/programa.service';
import { Programa } from '../../../programa/models/programa.model';
import { AuthService } from '../../../../core/services/auth.service';
import { nombreCompleto, coincideNombre } from '../../../../core/utils/nombre-utils';
import { PrintReporteDocentesComponent } from '../../../imprimibles/reporte-docentes/print-reporte-docentes';
import { ContratacionListStateService } from '../../services/contratacion-list-state.service';

@Component({
  selector: 'app-contratacion-list',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule, MatCardModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    PrintReporteDocentesComponent,
  ],
  templateUrl: './contratacion-list.html',
  styleUrl: './contratacion-list.css',
})
export class ContratacionListComponent implements OnInit, OnDestroy {
  private service = inject(ContratacionService);
  private programaService = inject(ProgramaService);
  private dialog = inject(MatDialog);
  private snackbar = inject(MatSnackBar);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);
  private listState = inject(ContratacionListStateService);
  private estadoInicial = this.listState.obtener();

  puedeEditar = computed(() => this.auth.hasPermiso('contrataciones.editar'));
  canCrear = computed(() => this.auth.hasPermiso('contrataciones.crear'));
  nombreCompleto = nombreCompleto;

  listaTotal = signal<ContratacionDocente[]>([]);
  programas = signal<Programa[]>([]);
  isLoading = signal(true);
  error = signal<string | null>(null);

  terminoBusqueda = signal(this.estadoInicial.terminoBusqueda);
  filtroProgramaId = signal<number | null>(this.estadoInicial.filtroProgramaId);
  filtroVersionId = signal<number | null>(this.estadoInicial.filtroVersionId);
  filtroEdicionId = signal<number | null>(this.estadoInicial.filtroEdicionId);
  filtroAnio = signal<number | null>(this.estadoInicial.filtroAnio);
  sortField = signal<'estado' | 'docente' | 'programa' | 'fecha_inicio'>(this.estadoInicial.sortField);
  sortDirection = signal<'asc' | 'desc'>(this.estadoInicial.sortDirection);
  agruparPor = signal<'ninguno' | 'docente' | 'modulo'>(this.estadoInicial.agruparPor);
  pageIndex = signal(this.estadoInicial.pageIndex);
  pageSize = signal(this.estadoInicial.pageSize);

  versionesDisponibles = computed(() => {
    const progId = this.filtroProgramaId();
    const map = new Map<number, { id: number; version: number }>();
    for (const c of this.listaTotal()) {
      if (progId && c.id_programa !== progId) continue;
      if (!c.id_programa_version) continue;
      if (!map.has(c.id_programa_version)) {
        map.set(c.id_programa_version, { id: c.id_programa_version, version: c.version });
      }
    }
    return [...map.values()].sort((a, b) => a.version - b.version);
  });

  edicionesDisponibles = computed(() => {
    const progId = this.filtroProgramaId();
    const versionId = this.filtroVersionId();
    const map = new Map<number, { id: number; edicion: number; gestion: string }>();
    for (const c of this.listaTotal()) {
      if (progId && c.id_programa !== progId) continue;
      if (versionId && c.id_programa_version !== versionId) continue;
      if (!c.id_programa_version_edicion) continue;
      if (!map.has(c.id_programa_version_edicion)) {
        map.set(c.id_programa_version_edicion, {
          id: c.id_programa_version_edicion,
          edicion: c.edicion,
          gestion: c.anio ? `${c.semestre}-${c.anio}` : '',
        });
      }
    }
    return [...map.values()].sort((a, b) => a.edicion - b.edicion);
  });

  aniosDisponibles = computed(() => {
    const set = new Set<number>();
    for (const c of this.listaTotal()) {
      if (c.anio) set.add(c.anio);
    }
    return [...set].sort((a, b) => b - a);
  });

  listaFiltrada = computed(() => {
    const busqueda = this.terminoBusqueda().toLowerCase().trim();
    const progId = this.filtroProgramaId();
    const versionId = this.filtroVersionId();
    const edicionId = this.filtroEdicionId();
    const anio = this.filtroAnio();
    const campo = this.sortField();
    const dir = this.sortDirection();

    const filtrados = this.listaTotal().filter(c => {
      if (progId && c.id_programa !== progId) return false;
      if (versionId && c.id_programa_version !== versionId) return false;
      if (edicionId && c.id_programa_version_edicion !== edicionId) return false;
      if (anio && c.anio !== anio) return false;
      if (busqueda) {
        const nombre = coincideNombre(c.docente, busqueda);
        const ci = c.docente.ci.toLowerCase();
        const codigoOferta = (c.codigo_oferta || '').toLowerCase();
        if (!nombre && !ci.includes(busqueda) && !codigoOferta.includes(busqueda)) return false;
      }
      return true;
    });

    const ordenEstados: Record<string, number> = {
      pendiente: 0,
      formalizado: 1,
      truncado: 2,
    };
    const factor = dir === 'asc' ? 1 : -1;

    return [...filtrados].sort((a, b) => {
      let cmp = 0;
      switch (campo) {
        case 'estado':
          cmp = (ordenEstados[a.estado] ?? 99) - (ordenEstados[b.estado] ?? 99);
          break;
        case 'docente':
          cmp = `${a.docente.apellido} ${a.docente.nombre}`.localeCompare(
            `${b.docente.apellido} ${b.docente.nombre}`
          );
          break;
        case 'programa':
          cmp = (a.programa_nombre || '').localeCompare(b.programa_nombre || '');
          break;
        case 'fecha_inicio':
          cmp = (a.fecha_inicio || '').localeCompare(b.fecha_inicio || '');
          break;
      }
      return cmp * factor;
    });
  });

  paginatedLista = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.listaFiltrada().slice(start, start + this.pageSize());
  });

  totalContrataciones = computed(() => this.listaTotal().length);
  totalPendientes = computed(() => this.listaTotal().filter(c => c.estado === 'pendiente').length);

  columnas: string[] = ['docente', 'sigla', 'modulo', 'fechas', 'codigoOferta', 'progreso', 'acciones'];

  onFiltroPrograma(id: number | null): void {
    this.filtroProgramaId.set(id);
    this.filtroVersionId.set(null);
    this.filtroEdicionId.set(null);
  }

  onFiltroVersion(id: number | null): void {
    this.filtroVersionId.set(id);
    this.filtroEdicionId.set(null);
  }

  tieneFiltros(): boolean {
    return !!(this.terminoBusqueda() || this.filtroProgramaId() || this.filtroVersionId()
      || this.filtroEdicionId() || this.filtroAnio());
  }

  limpiarFiltros(): void {
    this.terminoBusqueda.set('');
    this.filtroProgramaId.set(null);
    this.filtroVersionId.set(null);
    this.filtroEdicionId.set(null);
    this.filtroAnio.set(null);
  }

  labelPrograma(): string {
    const id = this.filtroProgramaId();
    if (!id) return 'Todos';
    return this.programas().find(p => p.id_programa === id)?.nombre_programa || 'Todos';
  }

  labelVersion(): string {
    const id = this.filtroVersionId();
    if (!id) return 'Todas';
    const v = this.versionesDisponibles().find(x => x.id === id);
    return v ? `V${v.version}` : 'Todas';
  }

  labelEdicion(): string {
    const id = this.filtroEdicionId();
    if (!id) return 'Todas';
    const e = this.edicionesDisponibles().find(x => x.id === id);
    return e ? `E${e.edicion}${e.gestion ? ' · ' + e.gestion : ''}` : 'Todas';
  }

  labelAnio(): string {
    return this.filtroAnio() ? String(this.filtroAnio()) : 'Todos';
  }

  fechaImpresion(): string {
    return new Date().toLocaleDateString('es-BO');
  }

  imprimirReporte(): void {
    window.print();
  }

  ngOnInit(): void {
    this.programaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.programas.set(data),
    });
    this.cargarDatos();
  }

  ngOnDestroy(): void {
    this.listState.guardar({
      terminoBusqueda: this.terminoBusqueda(),
      filtroProgramaId: this.filtroProgramaId(),
      filtroVersionId: this.filtroVersionId(),
      filtroEdicionId: this.filtroEdicionId(),
      filtroAnio: this.filtroAnio(),
      sortField: this.sortField(),
      sortDirection: this.sortDirection(),
      agruparPor: this.agruparPor(),
      pageIndex: this.pageIndex(),
      pageSize: this.pageSize(),
    });
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.error.set(null);

    this.service.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.listaTotal.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set('No se pudo establecer conexión con el servidor.');
        this.isLoading.set(false);
      },
    });
  }

  progresoTexto(c: ContratacionDocente): string {
    if (c.estado === 'formalizado') return 'Completado';
    if (c.estado === 'truncado') return 'Truncado';
    return 'Pendiente';
  }

  irADetalle(id: number): void {
    this.router.navigate(['/contrataciones', id]);
  }

  abrirNuevaContratacion(): void {
    const ref = this.dialog.open(ContratacionCreateComponent, {
      width: '820px',
      maxWidth: '95vw',
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((creada: ContratacionDocente | undefined) => {
      if (!creada) return;
      this.cargarDatos();
      this.router.navigate(['/contrataciones', creada.id_contratacion]);
    });
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  truncar(c: ContratacionDocente, event: Event): void {
    event.stopPropagation();
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: 'Truncar contratación',
        mensaje: `¿Está seguro de truncar la contratación de "${c.docente.nombre} ${c.docente.apellido}"? Los documentos quedarán como historial.`,
      },
    });

    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado) => {
      if (confirmado) {
        this.service.truncar(c.id_contratacion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => {
            this.snackbar.open('Contratación truncada', 'OK', { duration: 3000 });
            this.cargarDatos();
          },
          error: (err) => {
            this.snackbar.open(err.error?.detail || 'Error al truncar', 'Cerrar', { duration: 4000 });
          },
        });
      }
    });
  }

}
