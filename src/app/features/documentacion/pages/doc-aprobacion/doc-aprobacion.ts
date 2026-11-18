import { Component, OnInit, inject, signal, computed, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { DocumentacionService } from '../../services/documentacion.service';
import { AuthService } from '../../../../core/services/auth.service';
import { nombreCompleto as nombreCompletoFmt, inicialesNombre } from '../../../../core/utils/nombre-utils';
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../../core/utils/identificador-utils';
import { PostulanteResponse, ControlDocumentacionResponse } from '../../models/documentacion.model';
import { mediaUrl } from '../../../../core/services/media.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

interface GrupoModalidad {
  id_modalidad: number;
  nombre: string;
  postulantes: PostulanteResponse[];
}

export interface DocAprobacionData {
  idEdicion: number;
}

@Component({
  selector: 'app-doc-aprobacion',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatDialogModule,
    MatIconModule, MatButtonModule, MatTooltipModule, MatProgressSpinnerModule,
    MatFormFieldModule, MatInputModule, MatSnackBarModule,
  ],
  templateUrl: './doc-aprobacion.html',
  styleUrl: './doc-aprobacion.css',
})
export class DocAprobacionComponent implements OnInit {
  private service = inject(DocumentacionService);
  private auth = inject(AuthService);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  dialogRef = inject(MatDialogRef<DocAprobacionComponent>);
  data = inject<DocAprobacionData>(MAT_DIALOG_DATA);

  idEdicion = String(this.data.idEdicion);

  openFiltro = signal<'estado' | 'modalidad' | 'carrera' | null>(null);

  toggleFiltroPanel(key: 'estado' | 'modalidad' | 'carrera', event: MouseEvent): void {
    event.stopPropagation();
    this.openFiltro.set(this.openFiltro() === key ? null : key);
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.openFiltro.set(null);
  }

  close(): void {
    this.dialogRef.close();
  }

  postulantes = signal<PostulanteResponse[]>([]);
  isLoading = signal(true);

  filtroEstado = signal<string>('');
  filtroModalidad = signal<number | null>(null);
  filtroCarrera = signal<string | null>(null);
  busqueda = signal('');

  seleccionados = signal<Set<string>>(new Set());
  aprobandoSeleccion = signal(false);
  aprobandoDpa = signal<number | null>(null);
  rejectingKey = signal<string | null>(null);
  observaciones = signal<Record<string, string>>({});

  readonly sinCarreraConst = '__sin_carrera__';

  get canAprobar(): boolean {
    return this.auth.hasPermiso('documentos.aprobar_inscripcion') || this.auth.hasPermiso('documentos.aprobar_beca');
  }

  filtrados = computed(() => {
    const fes = this.filtroEstado();
    const fmo = this.filtroModalidad();
    const fca = this.filtroCarrera();
    const q = this.busqueda().trim().toLowerCase();
    return this.postulantes().filter(p => {
      if (fes === 'sin_avance' && p.docs_completados > 0) return false;
      if (fes === 'en_revision') {
        const tieneEntregado = p.control_documentacion.some(d => d.estado === 'entregado');
        const enCurso = p.docs_completados > 0 && p.docs_completados < p.docs_total;
        if (!tieneEntregado && !enCurso) return false;
      }
      if (fes === 'aprobados' && p.docs_completados !== p.docs_total) return false;
      if (fmo !== null && p.id_modalidad_academica !== fmo) return false;
      if (fca === this.sinCarreraConst) {
        if (p.id_carrera) return false;
      } else if (fca !== null && p.carrera !== fca) {
        return false;
      }
      if (q) {
        const nombre = `${p.alumno?.apellido || ''} ${p.alumno?.nombre || ''}`.toLowerCase();
        const ci = (p.alumno?.ci || '').toLowerCase();
        const numeroRegistro = (p.alumno?.numero_registro || '').toLowerCase();
        if (!nombre.includes(q) && !ci.includes(q) && !numeroRegistro.includes(q)) return false;
      }
      return true;
    });
  });

  grupos = computed<GrupoModalidad[]>(() => {
    const byMod = new Map<number, GrupoModalidad>();
    for (const p of this.filtrados()) {
      let g = byMod.get(p.id_modalidad_academica);
      if (!g) {
        g = { id_modalidad: p.id_modalidad_academica, nombre: p.nombre_modalidad, postulantes: [] };
        byMod.set(p.id_modalidad_academica, g);
      }
      g.postulantes.push(p);
    }
    return [...byMod.values()];
  });

  modalidadesDisponibles = computed(() => {
    const m = new Map<number, { id: number; nombre: string; count: number }>();
    for (const p of this.postulantes()) {
      const cur = m.get(p.id_modalidad_academica);
      if (cur) cur.count++;
      else m.set(p.id_modalidad_academica, { id: p.id_modalidad_academica, nombre: p.nombre_modalidad, count: 1 });
    }
    return [...m.values()];
  });

  carrerasDisponibles = computed(() => {
    const c = new Map<string, { nombre: string; count: number }>();
    let sinCarrera = 0;
    for (const p of this.postulantes()) {
      if (p.carrera) {
        const cur = c.get(p.carrera);
        if (cur) cur.count++;
        else c.set(p.carrera, { nombre: p.carrera, count: 1 });
      } else {
        sinCarrera++;
      }
    }
    return { carreras: [...c.values()], sinCarrera };
  });

  countSinAvance = computed(() => this.postulantes().filter(p => p.docs_completados === 0).length);
  countEnRevision = computed(() =>
    this.postulantes().filter(p =>
      p.control_documentacion.some(d => d.estado === 'entregado') ||
      (p.docs_completados > 0 && p.docs_completados < p.docs_total)).length);
  countAprobados = computed(() => this.postulantes().filter(p => p.docs_completados === p.docs_total).length);

  tieneFiltros = computed(() =>
    !!this.filtroEstado() || this.filtroModalidad() !== null ||
    this.filtroCarrera() !== null || this.busqueda().trim() !== '');

  onFiltroEstado(value: string): void {
    this.filtroEstado.set(this.filtroEstado() === value ? '' : value);
  }

  onFiltroModalidad(id: number): void {
    this.filtroModalidad.set(this.filtroModalidad() === id ? null : id);
  }

  onFiltroCarrera(nombre: string): void {
    this.filtroCarrera.set(this.filtroCarrera() === nombre ? null : nombre);
  }

  ngOnInit(): void {
    this.service.getPostulantesPorEdicion(Number(this.idEdicion))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => {
          this.postulantes.set(data);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.snackbar.open('Error al cargar la documentación', 'Cerrar', { duration: 3000 });
        },
      });
  }

  nombrePostulante(p: PostulanteResponse): string {
    return nombreCompletoFmt(p.alumno) || 'Sin datos';
  }

  identificadorPostulante(p: PostulanteResponse): string {
    return identificadorAlumno(p.alumno);
  }

  etiquetaIdentificadorPostulante(p: PostulanteResponse): string {
    return etiquetaIdentificadorAlumno(p.alumno);
  }

  iniciales(p: PostulanteResponse): string {
    return inicialesNombre(p.alumno);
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

  cellIcon(estado: string): string {
    const map: Record<string, string> = {
      pendiente: 'radio_button_unchecked',
      entregado: 'schedule',
      aceptado: 'check_circle',
      rechazado: 'cancel',
    };
    return map[estado] || 'help_outline';
  }

  badgeLabel(estado: string): string {
    const map: Record<string, string> = {
      aceptado: 'Aprobado',
      rechazado: 'Rechazado',
      entregado: 'En revisión',
      pendiente: 'Pendiente',
    };
    return map[estado] || estado;
  }

  progresoPct(p: PostulanteResponse): number {
    if (p.docs_total === 0) return 0;
    return Math.round((p.docs_completados / p.docs_total) * 100);
  }

  puedeAprobarDoc(d: ControlDocumentacionResponse): boolean {
    return (d.estado === 'pendiente' || d.estado === 'entregado') && this.canAprobar;
  }

  esAprobacionManual(d: ControlDocumentacionResponse): boolean {
    return d.estado === 'aceptado' && !d.url_documento;
  }

  keyOf(dpaId: number, d: ControlDocumentacionResponse): string {
    return `${dpaId}_${d.id_control_documentacion}`;
  }

  estaSeleccionado(dpaId: number, d: ControlDocumentacionResponse): boolean {
    return this.seleccionados().has(this.keyOf(dpaId, d));
  }

  toggleSeleccion(dpaId: number, d: ControlDocumentacionResponse): void {
    if (!this.puedeAprobarDoc(d)) return;
    const s = new Set(this.seleccionados());
    const k = this.keyOf(dpaId, d);
    if (s.has(k)) s.delete(k);
    else s.add(k);
    this.seleccionados.set(s);
    if (this.rejectingKey() === k) this.rejectingKey.set(null);
  }

  get seleccionadosCount(): number {
    return this.seleccionados().size;
  }

  confirmarAprobarSeleccionados(): void {
    const n = this.seleccionados().size;
    if (n === 0) return;
    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '460px',
      data: {
        titulo: '¿Aprobar los documentos seleccionados?',
        mensaje: `Se van a aprobar ${n} documento${n === 1 ? '' : 's'} en total.`
          + ' Asegurate de revisar cada uno antes de confirmar.',
        color: 'warn',
      },
    });
    ref.afterClosed().subscribe(ok => {
      if (ok) this.ejecutarAprobacionDeSeleccion();
    });
  }

  private ejecutarAprobacionDeSeleccion(): void {
    const porDpa = new Map<number, number[]>();
    for (const p of this.postulantes()) {
      for (const d of p.control_documentacion) {
        if (this.seleccionados().has(this.keyOf(p.id_detalle_programa_alumno, d))) {
          const arr = porDpa.get(p.id_detalle_programa_alumno) || [];
          arr.push(d.id_control_documentacion);
          porDpa.set(p.id_detalle_programa_alumno, arr);
        }
      }
    }
    const total = [...porDpa.values()].reduce((acc, v) => acc + v.length, 0);
    const dpaList = [...porDpa.entries()];
    let i = 0;
    let ok = 0;
    let errores = 0;
    this.aprobandoSeleccion.set(true);
    const siguiente = () => {
      if (i >= dpaList.length) {
        this.aprobandoSeleccion.set(false);
        this.aprobandoDpa.set(null);
        this.seleccionados.set(new Set());
        this.snackbar.open(
          errores === 0
            ? `Aprobados ${ok}/${total} documento${total === 1 ? '' : 's'}`
            : `Aprobados ${ok}/${total} · ${errores} con error`,
          'Cerrar', { duration: 3500 },
        );
        this.recargar();
        return;
      }
      const [dpaId, ids] = dpaList[i];
      this.aprobandoDpa.set(dpaId);
      this.service.aprobarTodos(dpaId, ids).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          ok += ids.length;
          i++;
          siguiente();
        },
        error: err => {
          errores++;
          this.snackbar.open(err.error?.detail || 'Error al aprobar', 'Cerrar', { duration: 2500 });
          i++;
          siguiente();
        },
      });
    };
    siguiente();
  }

  aprobarDpa(p: PostulanteResponse): void {
    const pendientes = p.control_documentacion.filter(d => d.estado === 'pendiente' || d.estado === 'entregado');
    if (pendientes.length === 0) return;
    this.aprobandoDpa.set(p.id_detalle_programa_alumno);
    this.service.aprobarTodos(p.id_detalle_programa_alumno).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.aprobandoDpa.set(null);
        this.snackbar.open(`Documentación de ${this.nombrePostulante(p)} aprobada`, 'Cerrar', { duration: 2500 });
        this.recargar();
      },
      error: err => {
        this.aprobandoDpa.set(null);
        this.snackbar.open(err.error?.detail || 'Error al aprobar', 'Cerrar', { duration: 3000 });
      },
    });
  }

  aprobarDoc(dpaId: number, d: ControlDocumentacionResponse): void {
    this.service.updateControlDocumentacion(d.id_control_documentacion, { estado: 'aceptado' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.snackbar.open('Documento aprobado', 'Cerrar', { duration: 1500 });
          this.recargar();
        },
        error: err => this.snackbar.open(err.error?.detail || 'Error', 'Cerrar', { duration: 3000 }),
      });
  }

  comenzarRechazo(dpaId: number, d: ControlDocumentacionResponse): void {
    const k = this.keyOf(dpaId, d);
    const s = new Set(this.seleccionados());
    s.delete(k);
    this.seleccionados.set(s);
    this.rejectingKey.set(k);
    this.observaciones.update(m => ({ ...m, [k]: d.observaciones || '' }));
  }

  cancelarRechazo(): void {
    this.rejectingKey.set(null);
  }

  motivoDe(dpaId: number, d: ControlDocumentacionResponse): string {
    return this.observaciones()[this.keyOf(dpaId, d)] ?? '';
  }

  setMotivo(dpaId: number, d: ControlDocumentacionResponse, valor: string): void {
    this.observaciones.update(m => ({ ...m, [this.keyOf(dpaId, d)]: valor }));
  }

  confirmarRechazo(dpaId: number, d: ControlDocumentacionResponse): void {
    const obs = this.motivoDe(dpaId, d).trim();
    if (!obs) {
      this.snackbar.open('Debe escribir un motivo de rechazo', 'Cerrar', { duration: 3000 });
      return;
    }
    this.service.updateControlDocumentacion(d.id_control_documentacion, {
      estado: 'rechazado',
      observaciones: obs,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.rejectingKey.set(null);
        this.snackbar.open('Documento rechazado', 'Cerrar', { duration: 1500 });
        this.recargar();
      },
      error: err => this.snackbar.open(err.error?.detail || 'Error', 'Cerrar', { duration: 3000 }),
    });
  }

  verDocumento(url: string): void {
    window.open(mediaUrl(url), '_blank');
  }

  private recargar(): void {
    this.service.getPostulantesPorEdicion(Number(this.idEdicion))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: data => this.postulantes.set(data),
        error: () => { /* el reload se refleja al siguiente intento */ },
      });
  }

  limpiarFiltros(): void {
    this.filtroEstado.set('');
    this.filtroModalidad.set(null);
    this.filtroCarrera.set(null);
    this.busqueda.set('');
  }
}