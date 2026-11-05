import { Component, OnInit, signal, computed, inject, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';
import { RotuloDialogComponent } from '../../components/rotulo-dialog/rotulo-dialog';
import { EditarInscripcionDialogComponent } from '../../components/editar-inscripcion-dialog/editar-inscripcion-dialog';
import { RetirarAdministrativoDialogComponent } from '../../components/retirar-administrativo-dialog/retirar-administrativo-dialog';
import { InscripcionEdicionItem } from '../../models/inscripcion-edicion.model';
import { SortDir, sortItems } from '../../../../core/utils/sort-utils';
import { AuthService } from '../../../../core/services/auth.service';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { nombreCompleto } from '../../../../core/utils/nombre-utils';
import { EdicionContextoComponent } from '../../../../shared/components/edicion-contexto/edicion-contexto';
import { PrintListaComponent } from '../../../imprimibles/lista-inscritos/print-lista';
import { InscribirAlumnoComponent } from '../inscribir-alumno/inscribir-alumno';

@Component({
  selector: 'app-inscripciones-edicion',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatFormFieldModule, MatInputModule,
    MatSnackBarModule, MatDialogModule, MatTableModule, MatPaginatorModule,
    EdicionContextoComponent, PrintListaComponent,
  ],
  templateUrl: './inscripcion-edicion.html',
  styleUrl: './inscripcion-edicion.css',
})
export class InscripcionesEdicionComponent implements OnInit {
  private service = inject(InscripcionEdicionService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);
  private edicionService = inject(EdicionService);
  private navBack = inject(NavigationBackService);
  private dialog = inject(MatDialog);

  puedeInscribir = computed(() => this.auth.hasPermiso('alumnos.crear'));
  puedeEditarInscripcion = computed(() => this.auth.hasPermiso('alumnos.editar'));
  puedeRetirarAdminGlobal = computed(() => this.auth.hasPermiso('alumnos.retirar_administrativo'));
  esEnCurso = computed(() => this.edicionData()?.estado === 'en_curso');

  nombreCompleto = nombreCompleto;

  edicionData = signal<ProgramaVersionEdicion | null>(null);

  allItems = signal<InscripcionEdicionItem[]>([]);
  items = signal<InscripcionEdicionItem[]>([]);
  isLoading = signal(true);

  filtroEstado = signal<string>('');
  filtroModalidad = signal<string>('');
  filtroCarrera = signal<string>('');
  busqueda = signal('');
  sortKey = signal<string>('alumno');
  sortDir = signal<SortDir>('asc');

  SIN_CARRERA = '__sin_carrera__';

  openFiltro = signal<'estado' | 'modalidad' | 'carrera' | null>(null);

  toggleFiltroPanel(key: 'estado' | 'modalidad' | 'carrera', event: MouseEvent): void {
    event.stopPropagation();
    this.openFiltro.set(this.openFiltro() === key ? null : key);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.openFiltro.set(null);
  }

  sortableKeys = ['alumno', 'ci', 'registro', 'descuento', 'modalidad', 'carrera', 'modulo', 'docs', 'estado'];

  columnas = ['numero', 'alumno', 'ci', 'registro', 'form', 'descuento', 'celular', 'modalidad', 'carrera', 'modulo', 'docs', 'estado', 'acciones'];

  estados = [
    { codigo: 'postulante', label: 'postulantes' },
    { codigo: 'observado', label: 'observados' },
    { codigo: 'inscrito', label: 'inscritos' },
    { codigo: 'incorporado', label: 'incorporados' },
    { codigo: 'finalizado', label: 'finalizados' },
    { codigo: 'graduado', label: 'graduados' },
    { codigo: 'retirado', label: 'retirados' },
  ];

  page = signal(0);
  perPage = signal(20);
  perPageOptions = [10, 20, 50, 100];

  total = computed(() => this.items().length);
  sortedItems = computed(() => this.sortItemsBy(this.items()));
  // El print es "para matricular" (CPD inscribe físicamente al alumno en el
  // programa) — solo corresponde a quien YA está confirmado como 'inscrito'.
  // Un postulante puede no terminar nunca su documentación (no hay forma de
  // aceptarlo todavía), y un retirado directamente se bajó — bug real 2026-11:
  // con filtroEstado='' el print mostraba cualquier estado.
  itemsImprimibles = computed(() => this.sortedItems().filter(i => i.estado === 'inscrito'));
  paginatedItems = computed(() => {
    const start = this.page() * this.perPage();
    return this.sortedItems().slice(start, start + this.perPage());
  });
  startIndex = computed(() => this.items().length === 0 ? 0 : this.page() * this.perPage() + 1);

  countPorEstado = computed(() => {
    const counts: Record<string, number> = {};
    for (const item of this.allItems()) {
      counts[item.estado] = (counts[item.estado] || 0) + 1;
    }
    return counts;
  });

  modalidadesDisponibles = computed(() => {
    const counts: Record<string, number> = {};
    for (const item of this.allItems()) {
      const key = item.modalidad;
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.entries(counts).map(([nombre, count]) => ({ nombre, count }));
  });

  carrerasDisponibles = computed(() => {
    const counts: Record<string, number> = {};
    let sinCarrera = 0;
    for (const item of this.allItems()) {
      if (item.id_carrera && item.carrera) {
        counts[item.carrera] = (counts[item.carrera] || 0) + 1;
      } else {
        sinCarrera += 1;
      }
    }
    return {
      carreras: Object.entries(counts).map(([nombre, count]) => ({ nombre, count })),
      sinCarrera,
    };
  });

  tieneFiltros = computed(() => !!this.filtroEstado() || !!this.busqueda() || !!this.filtroModalidad() || !!this.filtroCarrera());

  idEdicion = 0;

  ngOnInit(): void {
    this.idEdicion = Number(this.route.snapshot.paramMap.get('idEdicion'));
    if (!this.idEdicion) {
      this.router.navigate(['/inscripciones']);
      return;
    }
    this.edicionService.getById(this.idEdicion).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (ed) => this.edicionData.set(ed),
      error: () => {},
    });
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    this.service.getPorEdicion(this.idEdicion, 1, 500)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          this.allItems.set(data.items);
          this.aplicarFiltros();
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.snackbar.open('Error al cargar inscripciones', 'Cerrar', { duration: 3000 });
        },
      });
  }

  sortItemsBy(items: InscripcionEdicionItem[]): InscripcionEdicionItem[] {
    const key = this.sortKey();
    const dir = this.sortDir();
    const accessors: Record<string, (i: InscripcionEdicionItem) => unknown> = {
      alumno: i => `${i.alumno.apellido} ${i.alumno.nombre}`,
      ci: i => i.alumno.ci || '',
      registro: i => this.numeroRegistro(i),
      estado: i => i.estado,
      modalidad: i => i.modalidad,
      carrera: i => i.carrera || '',
      docs: i => (i.docs_total > 0 ? i.docs_completados / i.docs_total : -1),
      modulo: i => i.modulo_inicio,
      descuento: i => i.descuento_aplicado,
    };
    return sortItems(items, accessors[key] || accessors['alumno'], dir);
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

  sortIcon(key: string): string {
    if (this.sortKey() !== key) return 'swap_vert';
    return this.sortDir() === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  sortClase(key: string): string {
    return this.sortKey() === key ? `sorted ${this.sortDir()}` : '';
  }

  aplicarFiltros(): void {
    let result = this.allItems();
    const estado = this.filtroEstado();
    const modalidad = this.filtroModalidad();
    const carrera = this.filtroCarrera();
    const busqueda = this.busqueda().trim().toLowerCase();
    if (estado) result = result.filter(i => i.estado === estado);
    if (modalidad) result = result.filter(i => i.modalidad === modalidad);
    if (carrera) {
      result = result.filter(i => carrera === this.SIN_CARRERA
        ? !(i.id_carrera && i.carrera)
        : i.carrera === carrera);
    }
    if (busqueda) {
      result = result.filter(i =>
        i.alumno.nombre.toLowerCase().includes(busqueda) ||
        i.alumno.apellido.toLowerCase().includes(busqueda) ||
        (i.alumno.ci || '').toLowerCase().includes(busqueda) ||
        (i.alumno.correo || '').toLowerCase().includes(busqueda) ||
        (i.alumno.celular || '').toLowerCase().includes(busqueda)
      );
    }
    this.items.set(result);
    this.page.set(0);
  }

  onBusqueda(value: string): void {
    this.busqueda.set(value);
    this.aplicarFiltros();
  }

  onFiltroEstado(value: string): void {
    this.filtroEstado.set(this.filtroEstado() === value ? '' : value);
    this.aplicarFiltros();
  }

  onFiltroModalidad(value: string): void {
    this.filtroModalidad.set(this.filtroModalidad() === value ? '' : value);
    this.aplicarFiltros();
  }

  onFiltroCarrera(value: string): void {
    this.filtroCarrera.set(this.filtroCarrera() === value ? '' : value);
    this.aplicarFiltros();
  }

  limpiarFiltros(): void {
    this.filtroEstado.set('');
    this.filtroModalidad.set('');
    this.filtroCarrera.set('');
    this.busqueda.set('');
    this.aplicarFiltros();
  }

  onPageChange(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.perPage.set(event.pageSize);
  }

  irAInscribir(): void {
    const ref = this.dialog.open(InscribirAlumnoComponent, {
      data: { idEdicion: this.idEdicion },
      width: '900px',
      maxWidth: '95vw',
      autoFocus: false,
    });
    ref.afterClosed().subscribe(() => this.cargarDatos());
  }

  ciConExpedido(item: InscripcionEdicionItem): string {
    if (!item.alumno.ci) return '—';
    if (!item.alumno.expedido) return item.alumno.ci;
    return `${item.alumno.ci}-${item.alumno.expedido}`;
  }

  numeroRegistro(item: InscripcionEdicionItem): string {
    if (item.modalidad.trim().toLowerCase() === 'profesionales') {
      return item.numero_titulo_provision || '—';
    }
    return item.alumno.numero_registro || '—';
  }

  estadoClass(estado: string): string {
    const map: Record<string, string> = {
      postulante: 'estado-postulante',
      observado: 'estado-observado',
      inscrito: 'estado-inscrito',
      incorporado: 'estado-incorporado',
      finalizado: 'estado-finalizado',
      retirado: 'estado-retirado',
      graduado: 'estado-graduado',
    };
    return map[estado] || '';
  }

  chipClass(estado: string): string {
    return 'chip-' + estado;
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      postulante: 'Postulante',
      observado: 'Observado',
      inscrito: 'Inscrito',
      incorporado: 'Incorporado',
      finalizado: 'Finalizado',
      retirado: 'Retirado',
      graduado: 'Graduado',
    };
    return map[estado] || estado;
  }

  estadoIcon(estado: string): string {
    const map: Record<string, string> = {
      postulante: 'assignment_ind',
      observado: 'report_problem',
      inscrito: 'how_to_reg',
      incorporado: 'swap_horiz',
      finalizado: 'flag',
      retirado: 'person_remove',
      graduado: 'school',
    };
    return map[estado] || 'circle';
  }

  verTranscript(item: InscripcionEdicionItem): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/transcript', item.alumno.id_alumno], { queryParams: { idDpa: item.id_detalle_programa_alumno } });
  }

  puedeCorregir(item: InscripcionEdicionItem): boolean {
    return this.puedeEditarInscripcion() && (
      item.estado === 'postulante' || item.estado === 'observado' || item.estado === 'inscrito'
    );
  }

  editarInscripcion(item: InscripcionEdicionItem): void {
    const ref = this.dialog.open(EditarInscripcionDialogComponent, {
      data: { item },
      width: '660px',
      autoFocus: false,
    });
    ref.afterClosed().subscribe(ok => {
      if (ok) this.cargarDatos();
    });
  }

  puedeRetirarAdmin(item: InscripcionEdicionItem): boolean {
    return this.puedeRetirarAdminGlobal() && ['inscrito', 'incorporado', 'finalizado'].includes(item.estado);
  }

  retirarAdministrativo(item: InscripcionEdicionItem): void {
    const ref = this.dialog.open(RetirarAdministrativoDialogComponent, {
      data: { item },
      width: '560px',
      autoFocus: false,
    });
    ref.afterClosed().subscribe(ok => {
      if (ok) this.cargarDatos();
    });
  }

  contextoPrint(): { programa: string; version: number; codigo: string | null; edicion: number; semestre: string; precio: number | null; matricula: number | null } {
    const ed = this.edicionData();
    const pv = ed?.programa_version;
    return {
      programa: pv?.programa?.nombre_programa || 'Programa',
      version: pv?.version ?? 0,
      codigo: pv?.codigo_compuesto ?? pv?.programa?.codigo ?? null,
      edicion: ed?.edicion ?? 0,
      semestre: ed ? `${ed.semestre}-${ed.anio}` : '',
      precio: ed?.precio ?? null,
      matricula: ed?.matricula ?? null,
    };
  }

  fechaImpresion(): string {
    const d = new Date();
    return d.toLocaleDateString('es-BO');
  }

  imprimirLista(): void {
    window.print();
  }

  abrirRotulos(): void {
    if (this.allItems().length === 0) return;
    const ed = this.edicionData();
    const pv = ed?.programa_version;
    this.dialog.open(RotuloDialogComponent, {
      data: {
        items: this.allItems(),
        programa: pv?.programa?.nombre_programa || 'Programa',
        version: pv?.version ?? 0,
        edicion: ed?.edicion ?? 0,
        anio: ed?.anio ?? 0,
        semestre: ed?.semestre ?? 0,
      },
      width: '600px',
      autoFocus: false,
    });
  }
}
