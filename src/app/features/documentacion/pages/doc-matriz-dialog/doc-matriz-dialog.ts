import { Component, Inject, signal, inject, DestroyRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DocumentacionService } from '../../services/documentacion.service';
import { AuthService } from '../../../../core/services/auth.service';
import { nombreCompleto as nombreCompletoFmt, inicialesNombre } from '../../../../core/utils/nombre-utils';
import {
  PostulanteResponse,
  ControlDocumentacionResponse,
  RequisitoColumn,
} from '../../models/documentacion.model';
import { mediaUrl } from '../../../../core/services/media.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

export interface DocMatrizDialogData {
  postulante: PostulanteResponse;
  requisitos: RequisitoColumn[];
}

@Component({
  selector: 'app-doc-matriz-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatDialogModule,
    MatIconModule, MatButtonModule, MatTooltipModule,
    MatSnackBarModule, MatFormFieldModule, MatInputModule,
  ],
  templateUrl: './doc-matriz-dialog.html',
  styleUrl: './doc-matriz-dialog.css',
})
export class DocMatrizDialogComponent {
  private service = inject(DocumentacionService);
  private auth = inject(AuthService);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);

  rejectingDocId = signal<number | null>(null);
  observaciones = signal<Record<number, string>>({});
  aprobandoTodo = signal(false);
  seleccionados = signal<Set<number>>(new Set());
  numeroFormulario = signal('');
  guardandoNumero = signal(false);


  p: PostulanteResponse;
  requisitos: RequisitoColumn[];

  constructor(
    public dialogRef: MatDialogRef<DocMatrizDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: DocMatrizDialogData,
  ) {
    this.p = { ...data.postulante, control_documentacion: [...data.postulante.control_documentacion] };
    this.requisitos = data.requisitos;
    this.numeroFormulario.set(this.p.numero_formulario_descuento || '');
  }

  get nombreCompleto(): string {
    return nombreCompletoFmt(this.p.alumno) || 'Sin datos';
  }

  get iniciales(): string {
    return inicialesNombre(this.p.alumno);
  }

  get progresoPct(): number {
    if (this.p.docs_total === 0) return 0;
    return Math.round((this.p.docs_completados / this.p.docs_total) * 100);
  }

  getCelda(reqId: number): ControlDocumentacionResponse | null {
    return this.p.control_documentacion.find(d => d.id_requisito === reqId) || null;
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

  canApprove(doc: ControlDocumentacionResponse): boolean {
    return doc.estado === 'entregado' || doc.estado === 'pendiente';
  }

  isManualApproval(doc: ControlDocumentacionResponse): boolean {
    return doc.estado === 'aceptado' && !doc.url_documento;
  }

  get canAprobar(): boolean {
    return this.auth.hasPermiso('documentos.aprobar');
  }

  get tienePendientes(): boolean {
    return this.p.control_documentacion.some(d => d.estado === 'pendiente' || d.estado === 'entregado');
  }

  get seleccionadosCount(): number {
    return this.seleccionados().size;
  }

  esAprobarSeleccionable(doc: ControlDocumentacionResponse): boolean {
    return (doc.estado === 'pendiente' || doc.estado === 'entregado') && this.canAprobar;
  }

  estaSeleccionado(doc: ControlDocumentacionResponse): boolean {
    return this.seleccionados().has(doc.id_control_documentacion);
  }

  toggleSeleccion(doc: ControlDocumentacionResponse): void {
    if (!this.esAprobarSeleccionable(doc)) return;
    const s = new Set(this.seleccionados());
    if (s.has(doc.id_control_documentacion)) {
      s.delete(doc.id_control_documentacion);
    } else {
      s.add(doc.id_control_documentacion);
    }
    this.seleccionados.set(s);
    if (this.rejectingDocId()) {
      this.rejectingDocId.set(null);
    }
  }

  confirmarAprobarSeleccionados(): void {
    const ids = [...this.seleccionados()];
    if (ids.length === 0) return;
    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        titulo: '¿Aprobar los documentos seleccionados?',
        mensaje: `Se van a aprobar ${ids.length} documento${ids.length === 1 ? '' : 's'} de ${this.nombreCompleto}.`
          + ' Asegurate de revisar cada uno antes de confirmar.',
        color: 'warn',
      },
    });
    ref.afterClosed().subscribe(ok => {
      if (ok) this.aprobarTodo(ids);
    });
  }

  confirmarAprobarTodo(): void {
    const pendientes = this.p.control_documentacion.filter(d => d.estado === 'pendiente' || d.estado === 'entregado');
    if (pendientes.length === 0) return;
    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        titulo: '¿Aprobar toda la documentación?',
        mensaje: `Se van a aprobar ${pendientes.length} documento${pendientes.length === 1 ? '' : 's'} de ${this.nombreCompleto}.`
          + ' Esta acción aprueba de una sola vez toda la documentación pendiente y no se puede deshacer.',
        color: 'warn',
      },
    });
    ref.afterClosed().subscribe(ok => {
      if (ok) this.aprobarTodo();
    });
  }

  aprobarTodo(ids?: number[]): void {
    const aprobables = ids && ids.length > 0
      ? this.p.control_documentacion.filter(d => ids.includes(d.id_control_documentacion))
      : this.p.control_documentacion.filter(d => d.estado === 'pendiente' || d.estado === 'entregado');
    if (aprobables.length === 0) {
      this.seleccionados.set(new Set());
      return;
    }
    this.aprobandoTodo.set(true);
    this.service.aprobarTodos(this.p.id_detalle_programa_alumno, ids)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta: ControlDocumentacionResponse[]) => {
          const aprobadosIds = new Set(aprobables.map(d => d.id_control_documentacion));
          for (const d of this.p.control_documentacion) {
            if (aprobadosIds.has(d.id_control_documentacion)) {
              d.estado = 'aceptado';
              const r = respuesta.find(x => x.id_control_documentacion === d.id_control_documentacion);
              d.revisado_por = r?.revisado_por ?? d.revisado_por;
              d.revisado_por_id_usuario = r?.revisado_por_id_usuario ?? d.revisado_por_id_usuario;
              d.fecha_revision = r?.fecha_revision ?? d.fecha_revision;
            }
          }
          this.seleccionados.set(new Set());
          this.aprobandoTodo.set(false);
          this.recalcProgress();
          this.cdr.detectChanges();
          this.snackbar.open(
            `Documentación aprobada (${aprobables.length} documento${aprobables.length === 1 ? '' : 's'})`,
            'Cerrar', { duration: 2500 },
          );
        },
        error: err => {
          this.aprobandoTodo.set(false);
          this.snackbar.open(err.error?.detail || 'Error al aprobar la documentación', 'Cerrar', { duration: 3000 });
        },
      });
  }

  approveDoc(doc: ControlDocumentacionResponse): void {
    this.service.updateControlDocumentacion(doc.id_control_documentacion, { estado: 'aceptado' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r: ControlDocumentacionResponse) => {
          doc.estado = 'aceptado';
          doc.revisado_por = r?.revisado_por ?? doc.revisado_por;
          doc.revisado_por_id_usuario = r?.revisado_por_id_usuario ?? doc.revisado_por_id_usuario;
          doc.fecha_revision = r?.fecha_revision ?? doc.fecha_revision;
          this.recalcProgress();
          this.cdr.detectChanges();
          this.snackbar.open('Documento aprobado', 'Cerrar', { duration: 1500 });
        },
        error: err => this.snackbar.open(err.error?.detail || 'Error', 'Cerrar', { duration: 3000 }),
      });
  }

  startReject(doc: ControlDocumentacionResponse): void {
    const s = new Set(this.seleccionados());
    s.delete(doc.id_control_documentacion);
    this.seleccionados.set(s);
    this.rejectingDocId.set(doc.id_control_documentacion);
    this.observaciones.update(m => ({ ...m, [doc.id_control_documentacion]: doc.observaciones || '' }));
  }

  cancelReject(): void {
    this.rejectingDocId.set(null);
  }

  motivoDe(doc: ControlDocumentacionResponse): string {
    return this.observaciones()[doc.id_control_documentacion] ?? '';
  }

  setMotivo(doc: ControlDocumentacionResponse, valor: string): void {
    this.observaciones.update(m => ({ ...m, [doc.id_control_documentacion]: valor }));
  }

  confirmReject(doc: ControlDocumentacionResponse): void {
    const obs = this.motivoDe(doc).trim();
    if (!obs) {
      this.snackbar.open('Debe escribir un motivo de rechazo', 'Cerrar', { duration: 3000 });
      return;
    }

    this.service.updateControlDocumentacion(doc.id_control_documentacion, {
      estado: 'rechazado',
      observaciones: obs,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (r: ControlDocumentacionResponse) => {
        doc.estado = 'rechazado';
        doc.observaciones = obs;
        doc.revisado_por = r?.revisado_por ?? doc.revisado_por;
        doc.revisado_por_id_usuario = r?.revisado_por_id_usuario ?? doc.revisado_por_id_usuario;
        doc.fecha_revision = r?.fecha_revision ?? doc.fecha_revision;
        this.observaciones.update(m => ({ ...m, [doc.id_control_documentacion]: obs }));
        this.rejectingDocId.set(null);
        this.recalcProgress();
        this.cdr.detectChanges();
        this.snackbar.open('Documento rechazado', 'Cerrar', { duration: 1500 });
      },
      error: err => this.snackbar.open(err.error?.detail || 'Error', 'Cerrar', { duration: 3000 }),
    });
  }

  verDocumento(url: string): void {
    window.open(mediaUrl(url), '_blank');
  }

  guardarFormulario(): void {
    const valor = this.numeroFormulario().trim();
    this.guardandoNumero.set(true);
    this.service.guardarFormularioDescuento(this.p.id_detalle_programa_alumno, valor)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.guardandoNumero.set(false);
          this.p.numero_formulario_descuento = valor || null;
          this.snackbar.open(valor ? 'N° de Formulario guardado' : 'N° de Formulario eliminado', 'Cerrar', { duration: 1500 });
          this.cdr.detectChanges();
        },
        error: err => {
          this.guardandoNumero.set(false);
          this.snackbar.open(err.error?.detail || 'Error al guardar el N° de formulario', 'Cerrar', { duration: 3000 });
        },
      });
  }

  private recalcProgress(): void {
    this.p.docs_completados = this.p.control_documentacion.filter(d => d.estado === 'aceptado').length;
    const obligatorios = this.p.control_documentacion.filter(d => d.obligatorio);
    if (obligatorios.length > 0 && obligatorios.every(d => d.estado === 'aceptado') && this.p.estado === 'postulante') {
      this.p.estado = 'inscrito';
    }
  }

  close(): void {
    this.dialogRef.close(this.p);
  }
}
