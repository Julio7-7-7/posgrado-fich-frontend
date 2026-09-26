import { Component, OnInit, inject, signal, computed, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';
import { SolicitudConDetalle, SolicitudAdminItem, TipoSolicitud } from '../../../alumno/models/solicitud-incorporacion.model';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { SortDir, sortItems } from '../../../../core/utils/sort-utils';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { AuthService } from '../../../../core/services/auth.service';
import { coincideNombre } from '../../../../core/utils/nombre-utils';

@Component({
  selector: 'app-solicitudes-incorporacion',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDialogModule,
    MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule,
  ],
  template: `
    <div class="page-container">

      <div class="header-card">
        <div class="header-card-top">
          <div class="header-card-title">
            <div class="header-icon">
              <mat-icon>swap_horiz</mat-icon>
            </div>
            <div>
              <h2>Solicitudes</h2>
              <p class="subtitle">Gestionar solicitudes de incorporación, migración y reincorporación</p>
            </div>
          </div>
          @if (!isLoading()) {
            <div class="header-card-stats">
              <div class="summary-stat">
                <mat-icon>swap_horiz</mat-icon>
                <span class="summary-label">Solicitudes</span>
                <span class="summary-num">{{ allItems().length }}</span>
              </div>
              <div class="summary-stat stat-clickable" (click)="onFiltroEstado('pendiente')"
                   matTooltip="Ver solicitudes pendientes">
                <mat-icon>schedule</mat-icon>
                <span class="summary-label">Pendientes</span>
                <span class="summary-num">{{ countPendientes() }}</span>
              </div>
            </div>
          }
        </div>
      </div>

      <div class="control-panel">
        <div class="control-panel-top">
          <div class="filtro-trigger-wrap">
            <button type="button" class="filtro-trigger" [class.active]="!!filtroTipo()"
                    (click)="toggleFiltroPanel('tipo', $event)">
              <mat-icon>category</mat-icon>
              <span>Tipo</span>
              @if (filtroTipo()) { <span class="filtro-badge">1</span> }
              <mat-icon class="filtro-chevron" [class.open]="openFiltro() === 'tipo'">expand_more</mat-icon>
            </button>
            @if (openFiltro() === 'tipo') {
              <div class="filtro-dropdown" (click)="$event.stopPropagation()">
                <div class="filtros-chips">
                  <div class="stat-chip chip-incorporacion" [class.active]="filtroTipo() === 'incorporacion'"
                       (click)="onFiltroTipo('incorporacion')">
                    <mat-icon>school</mat-icon>
                    <span>{{ countIncorporaciones() }} Incorporación</span>
                  </div>
                  <div class="stat-chip chip-migracion" [class.active]="filtroTipo() === 'migracion'"
                       (click)="onFiltroTipo('migracion')">
                    <mat-icon>swap_horiz</mat-icon>
                    <span>{{ countMigraciones() }} Migración</span>
                  </div>
                  <div class="stat-chip chip-reincorporacion" [class.active]="filtroTipo() === 'reincorporacion'"
                       (click)="onFiltroTipo('reincorporacion')">
                    <mat-icon>restart_alt</mat-icon>
                    <span>{{ countReincorporaciones() }} Reincorporación</span>
                  </div>
                </div>
              </div>
            }
          </div>

          <div class="filtro-trigger-wrap">
            <button type="button" class="filtro-trigger" [class.active]="!!filtroEstado()"
                    (click)="toggleFiltroPanel('estado', $event)">
              <mat-icon>check_circle</mat-icon>
              <span>Estado</span>
              @if (filtroEstado()) { <span class="filtro-badge">1</span> }
              <mat-icon class="filtro-chevron" [class.open]="openFiltro() === 'estado'">expand_more</mat-icon>
            </button>
            @if (openFiltro() === 'estado') {
              <div class="filtro-dropdown" (click)="$event.stopPropagation()">
                <div class="filtros-chips">
                  <div class="stat-chip chip-borrador" [class.active]="filtroEstado() === 'borrador'"
                       (click)="onFiltroEstado('borrador')">
                    <mat-icon>edit_note</mat-icon>
                    <span>{{ countBorradores() }} Borrador</span>
                  </div>
                  <div class="stat-chip chip-pendiente" [class.active]="filtroEstado() === 'pendiente'"
                       (click)="onFiltroEstado('pendiente')">
                    <mat-icon>schedule</mat-icon>
                    <span>{{ countPendientes() }} Pendientes</span>
                  </div>
                  <div class="stat-chip chip-aprobado" [class.active]="filtroEstado() === 'aprobado'"
                       (click)="onFiltroEstado('aprobado')">
                    <mat-icon>check_circle</mat-icon>
                    <span>{{ countAprobados() }} Aprobadas</span>
                  </div>
                  <div class="stat-chip chip-rechazado" [class.active]="filtroEstado() === 'rechazado'"
                       (click)="onFiltroEstado('rechazado')">
                    <mat-icon>cancel</mat-icon>
                    <span>{{ countRechazadas() }} Rechazadas</span>
                  </div>
                </div>
              </div>
            }
          </div>

          <div class="filtro-trigger-wrap">
            <button type="button" class="filtro-trigger" [class.active]="creadoPorMi()"
                    (click)="toggleFiltroPanel('autor', $event)">
              <mat-icon>person</mat-icon>
              <span>Autor</span>
              @if (creadoPorMi()) { <span class="filtro-badge">1</span> }
              <mat-icon class="filtro-chevron" [class.open]="openFiltro() === 'autor'">expand_more</mat-icon>
            </button>
            @if (openFiltro() === 'autor') {
              <div class="filtro-dropdown" (click)="$event.stopPropagation()">
                <div class="filtros-chips">
                  <div class="stat-chip chip-autor" [class.active]="!creadoPorMi()"
                       (click)="onFiltroAutor('todas')">
                    <mat-icon>people</mat-icon>
                    <span>Todas</span>
                  </div>
                  <div class="stat-chip chip-autor-mi" [class.active]="creadoPorMi()"
                       (click)="onFiltroAutor('mi')">
                    <mat-icon>person</mat-icon>
                    <span>Creadas por mí</span>
                  </div>
                </div>
              </div>
            }
          </div>

          @if (tieneFiltros()) {
            <button class="clear-filter" (click)="limpiarFiltros()">
              <mat-icon>close</mat-icon>
              Limpiar
            </button>
          }

          <mat-form-field appearance="outline" class="search-field">
            <mat-icon matPrefix>search</mat-icon>
            <input matInput placeholder="Buscar por nombre, apellido o C.I. en todas las solicitudes"
                   [value]="busquedaTexto()"
                   (input)="onBusquedaTexto($any($event.target).value)" />
          </mat-form-field>
        </div>
      </div>

      @if (isLoading()) {
        <div class="loading-state">
          <mat-spinner diameter="40"></mat-spinner>
          <span>Cargando solicitudes...</span>
        </div>
      } @else if (items().length === 0) {
        <div class="empty-state">
          <mat-icon>swap_horiz</mat-icon>
          <h4>No hay solicitudes</h4>
          <p>{{ tieneFiltros() ? 'No se encontraron solicitudes con estos filtros.' : 'No hay solicitudes registradas.' }}</p>
        </div>
      } @else {
        <div class="table-section">
          <table mat-table [dataSource]="paginatedItems()" class="full-width-table">

            <ng-container matColumnDef="numero">
              <th mat-header-cell *matHeaderCellDef class="numero-cell col-center"> N° </th>
              <td mat-cell *matCellDef="let element; let i = index" class="numero-cell col-center">
                <span class="num-badge">{{ startIndex() + i }}</span>
              </td>
            </ng-container>

            <ng-container matColumnDef="alumno">
              <th mat-header-cell *matHeaderCellDef (click)="ordenarPor('alumno')" [class]="'sortable-active ' + sortClase('alumno')"> Alumno <mat-icon>{{ sortIcon('alumno') }}</mat-icon></th>
              <td mat-cell *matCellDef="let item">
                <div class="alumno-cell">
                  <div class="alumno-info">
                    <span class="alumno-name" [title]="(item.alumno_nombre || '') + ' ' + (item.alumno_apellido || '')">{{ item.alumno_nombre }} {{ item.alumno_apellido }}</span>
                    <span class="alumno-ci">{{ item.alumno_ci || '—' }}</span>
                  </div>
                </div>
              </td>
            </ng-container>

            <ng-container matColumnDef="solicitud">
              <th mat-header-cell *matHeaderCellDef (click)="ordenarPor('solicitud')" [class]="'sortable-active ' + sortClase('solicitud')"> Solicitud <mat-icon>{{ sortIcon('solicitud') }}</mat-icon></th>
              <td mat-cell *matCellDef="let item">
                <div class="solicitud-cell">
                  <div class="solicitud-top">
                    <span class="tipo-badge" [class]="'tipo-' + item.tipo">{{ tipoLabel(item) }}</span>
                    <span class="prog-name" [title]="item.programa_nombre || ''">{{ item.programa_nombre || 'Sin programa' }}</span>
                  </div>
                  <span class="solicitud-meta">
                    @if (item.edicion_numero) { Ed. {{ item.edicion_numero }} — {{ item.edicion_semestre }}-{{ item.edicion_anio }} · }
                    {{ convertirFecha(item.created_at) }}
                  </span>
                </div>
              </td>
            </ng-container>

            <ng-container matColumnDef="docs">
              <th mat-header-cell *matHeaderCellDef (click)="ordenarPor('docs')" [class]="'col-center sortable-active ' + sortClase('docs')"> Docs <mat-icon>{{ sortIcon('docs') }}</mat-icon></th>
              <td mat-cell *matCellDef="let item" class="col-center">
                <div class="docs-cell">
                  @if (item.documentos && item.documentos.length > 0) {
                    <div class="doc-dots">
                      @for (doc of item.documentos; track $index) {
                        <span class="doc-dot" [class.uploaded]="!!doc.url_documento"
                              [matTooltip]="(doc.nombre_requisito || 'Documento') + (doc.url_documento ? ' — recibido' : ' — pendiente')"></span>
                      }
                    </div>
                    <span class="doc-text">{{ docsSubidos(item) }}/{{ item.documentos.length }}</span>
                  } @else {
                    <span class="no-docs">—</span>
                  }
                </div>
              </td>
            </ng-container>

            <ng-container matColumnDef="estado">
              <th mat-header-cell *matHeaderCellDef (click)="ordenarPor('estado')" [class]="'col-center sortable-active ' + sortClase('estado')"> Estado <mat-icon>{{ sortIcon('estado') }}</mat-icon></th>
              <td mat-cell *matCellDef="let item" class="col-center" (click)="$event.stopPropagation()">
                @if (item.estado === 'borrador') {
                  <span class="estado-badge badge-borrador">
                    <mat-icon>edit_note</mat-icon>
                    <span>borrador</span>
                  </span>
                } @else if (item.estado === 'pendiente') {
                  @if (puedeAprobar()) {
                    <div class="action-btns">
                      <button class="btn-icon btn-reject" (click)="rechazar(item)" matTooltip="Rechazar solicitud">
                        <mat-icon>close</mat-icon>
                      </button>
                      <button class="btn-icon btn-approve" (click)="aprobar(item)" matTooltip="Revisar y aprobar">
                        <mat-icon>check</mat-icon>
                      </button>
                    </div>
                  } @else {
                    <span class="estado-badge badge-pendiente">
                      <mat-icon>schedule</mat-icon>
                      <span>pendiente</span>
                    </span>
                  }
                } @else if (item.estado === 'aprobado') {
                  <span class="estado-badge badge-aprobado">
                    <mat-icon>check_circle</mat-icon>
                    <span>aprobado</span>
                  </span>
                } @else {
                  <span class="estado-badge badge-rechazado">
                    <mat-icon>cancel</mat-icon>
                    <span>rechazado</span>
                  </span>
                }
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="columnas"></tr>
            <tr mat-row *matRowDef="let row; columns: columnas;" class="clickable-row"
                [class.pending-row]="row.estado === 'pendiente'"
                matTooltip="Revisar solicitud"
                (click)="abrirDetalle(row)"></tr>
          </table>
          <mat-paginator [length]="total()"
                         [pageSize]="perPage()"
                         [pageIndex]="page()"
                         [pageSizeOptions]="perPageOptions"
                         (page)="onPageChange($event)"
                         showFirstLastButtons>
          </mat-paginator>
        </div>
      }
    </div>
  `,
  styleUrl: './solicitudes-incorporacion.css',
})
export class SolicitudesIncorporacionComponent implements OnInit {
  private service = inject(InscripcionEdicionService);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private navBack = inject(NavigationBackService);
  private auth = inject(AuthService);

  puedeAprobar(): boolean {
    return this.auth.hasPermiso('solicitudes.aprobar');
  }

  allItems = signal<SolicitudAdminItem[]>([]);
  items = signal<SolicitudAdminItem[]>([]);
  isLoading = signal(true);
  filtroEstado = signal('');
  filtroTipo = signal<TipoSolicitud | ''>('');
  creadoPorMi = signal(false);
  busquedaTexto = signal('');
  openFiltro = signal<'' | 'tipo' | 'estado' | 'autor'>('');

  columnas = ['numero', 'alumno', 'solicitud', 'docs', 'estado'];

  page = signal(0);
  perPage = signal(20);
  perPageOptions = [10, 20, 50, 100];
  sortKey = signal<string>('fecha');
  sortDir = signal<SortDir>('desc');

  total = computed(() => this.items().length);
  sortedItems = computed(() => this.sortItemsBy(this.items()));
  paginatedItems = computed(() => {
    const start = this.page() * this.perPage();
    return this.sortedItems().slice(start, start + this.perPage());
  });
  startIndex = computed(() => this.items().length === 0 ? 0 : this.page() * this.perPage() + 1);

  countIncorporaciones = computed(() => this.allItems().filter(i => i.tipo === 'incorporacion').length);
  countMigraciones = computed(() => this.allItems().filter(i => i.tipo === 'migracion').length);
  countReincorporaciones = computed(() => this.allItems().filter(i => i.tipo === 'reincorporacion').length);
  countBorradores = computed(() => this.allItems().filter(i => i.estado === 'borrador').length);
  countPendientes = computed(() => this.allItems().filter(i => i.estado === 'pendiente').length);
  countAprobados = computed(() => this.allItems().filter(i => i.estado === 'aprobado').length);
  countRechazadas = computed(() => this.allItems().filter(i => i.estado === 'rechazado').length);

  ngOnInit(): void {
    this.cargarTodas();
  }

  toggleFiltroPanel(key: 'tipo' | 'estado' | 'autor', $event: MouseEvent): void {
    $event.stopPropagation();
    this.openFiltro.set(this.openFiltro() === key ? '' : key);
  }

  @HostListener('document:click')
  cerrarPaneles(): void {
    this.openFiltro.set('');
  }

  tieneFiltros(): boolean {
    return !!this.filtroTipo() || !!this.filtroEstado() || this.creadoPorMi() || !!this.busquedaTexto();
  }

  onFiltroAutor(value: 'todas' | 'mi'): void {
    const mi = value === 'mi';
    if (this.creadoPorMi() === mi) return;
    this.creadoPorMi.set(mi);
    this.cargarTodas();
  }

  private static readonly FETCH_PAGE_SIZE = 100;

  cargarTodas(): void {
    this.isLoading.set(true);
    this.allItems.set([]);
    this.cargarPagina(1);
  }

  private cargarPagina(page: number): void {
    const perPage = SolicitudesIncorporacionComponent.FETCH_PAGE_SIZE;
    this.service.getSolicitudes(undefined, undefined, this.creadoPorMi(), undefined, page, perPage)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          const mapped: SolicitudAdminItem[] = data.map(s => this.mapSolicitud(s));
          this.allItems.update(prev => [...prev, ...mapped]);
          if (data.length === perPage) {
            this.cargarPagina(page + 1);
            return;
          }
          this.allItems.update(all => [...all].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
          this.aplicarFiltros();
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        },
      });
  }

  mapSolicitud(s: SolicitudConDetalle): SolicitudAdminItem {
    return {
      tipo: s.tipo_codigo as TipoSolicitud,
      id: s.id_solicitud ?? 0,
      estado: s.estado,
      created_at: s.created_at,
      id_alumno: s.id_alumno,
      alumno_nombre: s.alumno_nombre,
      alumno_apellido: s.alumno_apellido,
      alumno_ci: s.alumno_ci,
      id_detalle_programa_alumno: s.id_detalle_origen,
      dpa_estado: s.dpa_estado,
      edicion_numero: s.edicion_numero,
      edicion_anio: s.edicion_anio,
      edicion_semestre: s.edicion_semestre,
      programa_nombre: s.programa_nombre,
      documentos: s.documentos,
      motivo_rechazo: s.motivo_rechazo,
      creado_por: s.creado_por,
    };
  }

  aplicarFiltros(): void {
    let result = this.allItems();
    const tipo = this.filtroTipo();
    const estado = this.filtroEstado();
    const texto = this.busquedaTexto().trim();
    if (tipo) result = result.filter(i => i.tipo === tipo);
    if (estado) result = result.filter(i => i.estado === estado);
    if (texto) {
      result = result.filter(i =>
        coincideNombre({ nombre: i.alumno_nombre, apellido: i.alumno_apellido }, texto)
        || (i.alumno_ci || '').toLowerCase().includes(texto.toLowerCase())
      );
    }
    this.items.set(result);
    this.page.set(0);
  }

  onBusquedaTexto(value: string): void {
    this.busquedaTexto.set(value);
    this.aplicarFiltros();
  }

  onFiltroTipo(value: TipoSolicitud | ''): void {
    this.filtroTipo.set(this.filtroTipo() === value ? '' : value);
    this.aplicarFiltros();
  }

  onFiltroEstado(value: string): void {
    this.filtroEstado.set(this.filtroEstado() === value ? '' : value);
    this.aplicarFiltros();
  }

  limpiarFiltros(): void {
    this.filtroTipo.set('');
    this.filtroEstado.set('');
    this.busquedaTexto.set('');
    const habiaCreadoPorMi = this.creadoPorMi();
    this.creadoPorMi.set(false);
    this.aplicarFiltros();
    if (habiaCreadoPorMi) this.cargarTodas();
  }

  onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.perPage.set(event.pageSize);
  }

  sortItemsBy(items: SolicitudAdminItem[]): SolicitudAdminItem[] {
    const key = this.sortKey();
    const dir = this.sortDir();
    const accessors: Record<string, (i: SolicitudAdminItem) => unknown> = {
      alumno: i => `${i.alumno_apellido} ${i.alumno_nombre}`,
      solicitud: i => i.tipo,
      fecha: i => new Date(i.created_at).getTime(),
      docs: i => this.docsSubidos(i),
      estado: i => i.estado,
    };
    return sortItems(items, accessors[key] || accessors['fecha'], dir);
  }

  ordenarPor(key: string): void {
    if (this.sortKey() === key) {
      this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortKey.set(key);
      this.sortDir.set('asc');
    }
    this.page.set(0);
  }

  sortClase(key: string): string {
    return this.sortKey() === key ? `sorted ${this.sortDir()}` : '';
  }

  sortIcon(key: string): string {
    if (this.sortKey() !== key) return 'swap_vert';
    return this.sortDir() === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  tipoLabel(item: SolicitudAdminItem): string {
    switch (item.tipo) {
      case 'incorporacion': return 'Incorporación';
      case 'migracion': return 'Migración';
      case 'reincorporacion': return 'Reincorporación';
      default: return item.tipo;
    }
  }

  convertirFecha(fecha: string): string {
    if (!fecha) return '—';
    const d = new Date(fecha);
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  docsSubidos(item: SolicitudAdminItem): number {
    return item.documentos?.filter(d => !!d.url_documento).length || 0;
  }

  abrirDetalle(item: SolicitudAdminItem): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/solicitudes', item.id, 'revisar']);
  }

  aprobar(item: SolicitudAdminItem): void {
    if (item.tipo === 'reincorporacion') {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        data: {
          titulo: 'Aprobar reincorporación',
          mensaje: `¿Aprobar la reincorporación de ${item.alumno_nombre} ${item.alumno_apellido}? El alumno volverá al estado "Inscrito" en la edición.`,
        },
      });
      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          this.service.aprobarSolicitud(item.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: () => {
                this.snackBar.open('Reincorporación aprobada', 'Cerrar', { duration: 3000 });
                this.cargarTodas();
              },
              error: (err) => {
                this.snackBar.open(err.error?.detail || 'Error al aprobar', 'Cerrar', { duration: 4000 });
              },
            });
        }
      });
      return;
    }
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/solicitudes', item.id, 'revisar']);
  }

  rechazar(item: SolicitudAdminItem): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        titulo: 'Rechazar solicitud',
        mensaje: `¿Rechazar la solicitud de ${item.tipo} de ${item.alumno_nombre} ${item.alumno_apellido}?`,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.service.rechazarSolicitud(item.id, 'Solicitud rechazada por el administrador')
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({
            next: () => {
              this.snackBar.open('Solicitud rechazada', 'Cerrar', { duration: 3000 });
              this.cargarTodas();
            },
            error: (err) => {
              this.snackBar.open(err.error?.detail || 'Error al rechazar', 'Cerrar', { duration: 4000 });
            },
          });
      }
    });
  }
}
