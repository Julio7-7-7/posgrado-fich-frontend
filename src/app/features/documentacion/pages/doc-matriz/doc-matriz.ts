import { Component, OnInit, signal, computed, inject, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DocumentacionService } from '../../services/documentacion.service';
import {
  PostulanteResponse,
  RequisitoColumn,
} from '../../models/documentacion.model';
import { DocMatrizDialogComponent } from '../doc-matriz-dialog/doc-matriz-dialog';
import { DocAprobacionComponent } from '../doc-aprobacion/doc-aprobacion';
import { nombreCompleto } from '../../../../core/utils/nombre-utils';
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../../core/utils/identificador-utils';
import { sortItems, SortDir } from '../../../../core/utils/sort-utils';
import { EdicionContextoComponent } from '../../../../shared/components/edicion-contexto/edicion-contexto';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { PrintMatrizDocComponent } from '../../../imprimibles/matriz-documentacion/print-matriz-doc';
import { AuthService } from '../../../../core/services/auth.service';

export interface GrupoModalidad {
  id_modalidad: number;
  nombre: string;
  requisitos: RequisitoColumn[];
  postulantes: PostulanteResponse[];
}

const SIN_CARRERA = '__sin_carrera__';

const CARTAS: Record<number, string> = {
  6: 'Incorporación',
  7: 'Reincorporación',
  8: 'Migración',
};

function esCarta(requisitoNombre: string): boolean {
  return requisitoNombre.toLowerCase().startsWith('carta de solicitud');
}

@Component({
  selector: 'app-doc-matriz',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatProgressBarModule,
    MatSnackBarModule, MatDialogModule, EdicionContextoComponent,
    PrintMatrizDocComponent, MatTableModule,
    MatFormFieldModule, MatInputModule,
  ],
  templateUrl: './doc-matriz.html',
  styleUrl: './doc-matriz.css',
})
export class DocMatrizComponent implements OnInit {
  private service = inject(DocumentacionService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private edicionService = inject(EdicionService);
  private auth = inject(AuthService);

  get canAprobar(): boolean {
    return this.auth.hasPermiso('documentos.aprobar_inscripcion') || this.auth.hasPermiso('documentos.aprobar_beca');
  }

  idEdicion = 0;

  postulantes = signal<PostulanteResponse[]>([]);
  allPostulantes = signal<PostulanteResponse[]>([]);
  grupos = signal<GrupoModalidad[]>([]);
  gruposRetirados = signal<GrupoModalidad[]>([]);
  showRetirados = signal(false);
  isLoading = signal(true);
  filtroEstado = signal('');
  filtroModalidad = signal<number | ''>('');
  filtroCarrera = signal<string>('');
  busqueda = signal('');
  sortsModalidad = signal<Record<number, SortDir>>({});
  edicionData = signal<ProgramaVersionEdicion | null>(null);

  total = computed(() => this.postulantes().length);
  totalRetirados = computed(() => this.gruposRetirados().reduce((acc, g) => acc + g.postulantes.length, 0));
  gruposImpresion = computed(() => {
    const todos = this.agruparPorModalidad(this.postulantes());
    return todos.map(g => ({ ...g, postulantes: this.alumnosOrdenados(g) }));
  });
  countSinAvance = computed(() => this.allPostulantes().filter(p => p.docs_completados === 0).length);
  countEnRevision = computed(() => this.allPostulantes().filter(p => p.docs_completados > 0 && p.docs_completados < p.docs_total).length);
  countAprobados = computed(() => this.allPostulantes().filter(p => p.docs_completados === p.docs_total && p.docs_total > 0).length);

  modalidadesDisponibles = computed(() => {
    const seen = new Set<number>();
    const counts = new Map<number, number>();
    for (const p of this.allPostulantes()) {
      if (seen.has(p.id_modalidad_academica)) {
        counts.set(p.id_modalidad_academica, counts.get(p.id_modalidad_academica)! + 1);
      } else {
        seen.add(p.id_modalidad_academica);
        counts.set(p.id_modalidad_academica, 1);
      }
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({ id, nombre: this.allPostulantes().find(p => p.id_modalidad_academica === id)?.nombre_modalidad || `Modalidad ${id}`, count }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  });

  carrerasDisponibles = computed(() => {
    const counts = new Map<string, number>();
    let sinCarrera = 0;
    for (const p of this.allPostulantes()) {
      if (p.id_carrera && p.carrera) {
        counts.set(p.carrera, (counts.get(p.carrera) || 0) + 1);
      } else {
        sinCarrera++;
      }
    }
    return {
      carreras: Array.from(counts.entries())
        .map(([nombre, count]) => ({ nombre, count }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      sinCarrera,
    };
  });

  tieneFiltros = computed(() => !!this.filtroEstado() || this.filtroModalidad() !== '' || this.filtroCarrera() !== '' || !!this.busqueda());

  openFiltro = signal<'estado' | 'modalidad' | 'carrera' | null>(null);

  toggleFiltroPanel(key: 'estado' | 'modalidad' | 'carrera', event: MouseEvent): void {
    event.stopPropagation();
    this.openFiltro.set(this.openFiltro() === key ? null : key);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.openFiltro.set(null);
  }

  ngOnInit(): void {
    this.idEdicion = Number(this.route.snapshot.paramMap.get('idEdicion'));
    if (!this.idEdicion) {
      this.router.navigate(['/documentacion']);
      return;
    }

    this.service.getPostulantesPorEdicion(this.idEdicion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.allPostulantes.set(data);
        this.aplicarFiltro();
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackbar.open('Error al cargar postulantes', 'Cerrar', { duration: 3000 });
      },
    });

    this.edicionService.getById(this.idEdicion).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: ed => this.edicionData.set(ed),
      error: () => {},
    });
  }

  private agruparPorModalidad(data: PostulanteResponse[]): GrupoModalidad[] {
    const map = new Map<number, { nombre: string; postulantes: PostulanteResponse[] }>();

    for (const p of data) {
      const key = p.id_modalidad_academica;
      if (!map.has(key)) {
        map.set(key, { nombre: p.nombre_modalidad, postulantes: [] });
      }
      map.get(key)!.postulantes.push(p);
    }

    const result: GrupoModalidad[] = [];
    for (const [id, grupo] of map) {
      const seen = new Map<number, string>();
      for (const p of grupo.postulantes) {
        for (const doc of p.control_documentacion) {
          if (!seen.has(doc.id_requisito)) {
            seen.set(doc.id_requisito, doc.requisito_nombre || `Requisito #${doc.id_requisito}`);
          }
        }
      }
      result.push({
        id_modalidad: id,
        nombre: grupo.nombre,
        requisitos: Array.from(seen.entries())
          .filter(([, nombre]) => !esCarta(nombre))
          .map(([rid, nombre]) => ({ id: rid, nombre })),
        postulantes: grupo.postulantes,
      });
    }

    return result;
  }

  columnasDe(grupo: GrupoModalidad): string[] {
    return ['numero', 'alumno', 'estado', ...grupo.requisitos.map(r => 'req_' + r.id), 'progreso'];
  }

  aplicarFiltro(): void {
    const filtro = this.filtroEstado();
    const modalidad = this.filtroModalidad();
    const carreraId = this.filtroCarrera();
    const all = this.allPostulantes();

    let filtered: PostulanteResponse[] = all.filter(p => {
      if (filtro === 'sin_avance' && p.docs_completados !== 0) return false;
      if (filtro === 'en_revision' && !(p.docs_completados > 0 && p.docs_completados < p.docs_total)) return false;
      if (filtro === 'aprobados' && !(p.docs_completados === p.docs_total && p.docs_total > 0)) return false;
      if (modalidad !== '' && p.id_modalidad_academica !== modalidad) return false;
      if (carreraId !== '') {
        if (carreraId === SIN_CARRERA) {
          if (p.id_carrera && p.carrera) return false;
        } else if (p.carrera !== carreraId) {
          return false;
        }
      }
      const q = this.busqueda().trim().toLowerCase();
      if (q) {
        const nombre = `${p.alumno?.apellido || ''} ${p.alumno?.nombre || ''}`.toLowerCase();
        const ci = (p.alumno?.ci || '').toLowerCase();
        const numeroRegistro = (p.alumno?.numero_registro || '').toLowerCase();
        if (!nombre.includes(q) && !ci.includes(q) && !numeroRegistro.includes(q)) return false;
      }
      return true;
    });

    this.postulantes.set(filtered);
    this.grupos.set(this.agruparPorModalidad(filtered.filter(p => p.estado !== 'retirado')));
    this.gruposRetirados.set(this.agruparPorModalidad(filtered.filter(p => p.estado === 'retirado')));
  }

  onFiltroEstado(value: string): void {
    this.filtroEstado.set(this.filtroEstado() === value ? '' : value);
    this.aplicarFiltro();
  }

  onFiltroModalidad(id: number | ''): void {
    this.filtroModalidad.set(this.filtroModalidad() === id ? '' : id);
    this.aplicarFiltro();
  }

  onFiltroCarrera(nombre: string): void {
    this.filtroCarrera.set(this.filtroCarrera() === nombre ? '' : nombre);
    this.aplicarFiltro();
  }

  limpiarFiltros(): void {
    this.filtroEstado.set('');
    this.filtroModalidad.set('');
    this.filtroCarrera.set('');
    this.busqueda.set('');
    this.aplicarFiltro();
  }

  onBusqueda(valor: string): void {
    this.busqueda.set(valor);
    this.aplicarFiltro();
  }

  identificadorAlumno(p: PostulanteResponse): string {
    return identificadorAlumno(p.alumno);
  }

  etiquetaIdentificadorAlumno(p: PostulanteResponse): string {
    return etiquetaIdentificadorAlumno(p.alumno);
  }

  getCeldaEstado(p: PostulanteResponse, reqId: number): string {
    const doc = p.control_documentacion.find(d => d.id_requisito === reqId);
    return doc?.estado || 'sin_doc';
  }

  cellIcon(estado: string): string {
    const map: Record<string, string> = {
      pendiente: 'radio_button_unchecked',
      entregado: 'schedule',
      aceptado: 'check_circle',
      rechazado: 'cancel',
      sin_doc: 'remove',
    };
    return map[estado] || 'help_outline';
  }

  progresoPct(p: PostulanteResponse): number {
    if (p.docs_total === 0) return 0;
    return Math.round((p.docs_completados / p.docs_total) * 100);
  }

  nombrePostulante(p: PostulanteResponse): string {
    return nombreCompleto(p.alumno);
  }

  alumnosOrdenados(grupo: GrupoModalidad): PostulanteResponse[] {
    const dir = this.sortsModalidad()[grupo.id_modalidad];
    if (!dir) return grupo.postulantes;
    return sortItems(
      grupo.postulantes,
      p => `${p.alumno?.apellido ?? ''} ${p.alumno?.nombre ?? ''}`.trim(),
      dir
    );
  }

  ordenarPorNombre(idModalidad: number): void {
    this.sortsModalidad.update(sorts => {
      const next = sorts[idModalidad] === 'asc' ? 'desc' : 'asc';
      return { ...sorts, [idModalidad]: next };
    });
  }

  sortIconNombre(idModalidad: number): string {
    const dir = this.sortsModalidad()[idModalidad];
    if (!dir) return 'swap_vert';
    return dir === 'asc' ? 'arrow_upward' : 'arrow_downward';
  }

  sortClaseNombre(idModalidad: number): string {
    const dir = this.sortsModalidad()[idModalidad];
    return dir ? `col-alumno sortable-active sorted ${dir}` : 'col-alumno sortable-active';
  }

  tipoCarta(p: PostulanteResponse): string | null {
    for (const doc of p.control_documentacion) {
      if (CARTAS[doc.id_requisito]) {
        return CARTAS[doc.id_requisito];
      }
    }
    return null;
  }

  estadoClass(estado: string): string {
    const map: Record<string, string> = {
      postulante: 'estado-postulante',
      observado: 'estado-observado',
      inscrito: 'estado-inscrito',
      incorporado: 'estado-incorporado',
      finalizado: 'estado-finalizado',
      retirado: 'estado-retirado',
    };
    return map[estado] || '';
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      postulante: 'Postulante',
      observado: 'Observado',
      inscrito: 'Inscrito',
      incorporado: 'Incorporado',
      finalizado: 'Finalizado',
      retirado: 'Retirado',
    };
    return map[estado] || estado;
  }

  openDetail(p: PostulanteResponse, event: MouseEvent, requisitosGrupo: RequisitoColumn[]): void {
    event.stopPropagation();
    const dialogRef = this.dialog.open(DocMatrizDialogComponent, {
      width: '780px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: '85vh',
      data: { postulante: p, requisitos: requisitosGrupo },
      panelClass: 'doc-matriz-dialog',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe(updated => {
      if (updated) {
        this.replacePostulante(updated);
      }
    });
  }

  private replacePostulante(updated: PostulanteResponse): void {
    const current = this.postulantes().map(p =>
      p.id_detalle_programa_alumno === updated.id_detalle_programa_alumno ? updated : p
    );
    this.postulantes.set(current);
    this.grupos.set(this.agruparPorModalidad(current.filter(p => p.estado !== 'retirado')));
    this.gruposRetirados.set(this.agruparPorModalidad(current.filter(p => p.estado === 'retirado')));
  }

  sinCarreraConst = SIN_CARRERA;

  cellSimbolo(estado: string): string {
    const map: Record<string, string> = {
      pendiente: '○',
      entregado: '◫',
      aceptado: '✓',
      rechazado: '✗',
      sin_doc: '·',
    };
    return map[estado] || '·';
  }

  contextoPrint(): { programa: string; programaCodigo: string | null; version: number | string; edicion: number | string; gestion: string } {
    const ed = this.edicionData();
    const pv = ed?.programa_version;
    return {
      programa: pv?.programa?.nombre_programa || 'Programa',
      programaCodigo: pv?.codigo_compuesto || pv?.programa?.codigo || null,
      version: pv?.version ?? '?',
      edicion: ed?.edicion ?? '?',
      gestion: `${ed?.semestre ?? '?'}-${ed?.anio ?? '?'}`,
    };
  }

  fechaImpresion(): string {
    return new Date().toLocaleDateString('es-BO');
  }

  imprimirMatriz(): void {
    window.print();
  }

  irAAprobacion(): void {
    const ref = this.dialog.open(DocAprobacionComponent, {
      data: { idEdicion: this.idEdicion },
      width: '980px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: '90vh',
      autoFocus: false,
    });
    ref.afterClosed().subscribe(() => this.recargar());
  }

  private recargar(): void {
    this.service.getPostulantesPorEdicion(this.idEdicion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.allPostulantes.set(data);
        this.aplicarFiltro();
      },
      error: () => {},
    });
  }
}
