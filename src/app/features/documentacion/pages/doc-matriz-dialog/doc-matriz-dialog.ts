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
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../../core/utils/identificador-utils';
import {
  PostulanteResponse,
  ControlDocumentacionResponse,
  RequisitoColumn,
} from '../../models/documentacion.model';
import { mediaUrl } from '../../../../core/services/media.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { RetirarAdministrativoDialogComponent } from '../../../inscripciones/components/retirar-administrativo-dialog/retirar-administrativo-dialog';
import { RechazarBecaDialogComponent } from '../../components/rechazar-beca-dialog/rechazar-beca-dialog';
import { escalaPlazoCarpetaFisica, EscalaPlazoCarpetaFisica } from '../../../../core/utils/plazo-carpeta-fisica-utils';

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

  get identificadorAlumno(): string {
    return identificadorAlumno(this.p.alumno);
  }

  get etiquetaIdentificadorAlumno(): string {
    return etiquetaIdentificadorAlumno(this.p.alumno);
  }

  get progresoPct(): number {
    if (this.p.docs_total === 0) return 0;
    return Math.round((this.p.docs_completados / this.p.docs_total) * 100);
  }

  get filasOrdenadas(): ControlDocumentacionResponse[] {
    return [...this.p.control_documentacion].sort((a, b) =>
      a.origen === b.origen ? 0 : a.origen === 'inscripcion' ? -1 : 1
    );
  }

  esPrimeraFilaDeOrigen(index: number): boolean {
    const filas = this.filasOrdenadas;
    return index === 0 || filas[index - 1].origen !== filas[index].origen;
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

  puedeAprobarOrigen(origen: 'inscripcion' | 'beca'): boolean {
    return this.auth.hasPermiso(origen === 'beca' ? 'documentos.aprobar_beca' : 'documentos.aprobar_inscripcion');
  }

  get tieneAlgunPermisoAprobar(): boolean {
    return this.puedeAprobarOrigen('inscripcion') || this.puedeAprobarOrigen('beca');
  }

  get tienePendientes(): boolean {
    return this.p.control_documentacion.some(d => d.estado === 'pendiente' || d.estado === 'entregado');
  }

  get seleccionadosCount(): number {
    return this.seleccionados().size;
  }

  esAprobarSeleccionable(doc: ControlDocumentacionResponse): boolean {
    return (doc.estado === 'pendiente' || doc.estado === 'entregado') && this.puedeAprobarOrigen(doc.origen);
  }

  get puedeConfirmarInscripcion(): boolean {
    return this.auth.hasPermiso('alumnos.confirmar_inscripcion_beca')
      && this.p.estado === 'postulante' && !this.p.inscripcion_confirmada
      && this.p.control_documentacion
           .filter(d => d.origen === 'inscripcion')
           .every(d => d.estado === 'aceptado');
  }

  get puedeConfirmarBeca(): boolean {
    return this.auth.hasPermiso('alumnos.confirmar_inscripcion_beca')
      && !!this.p.id_tipo_descuento && !this.p.beca_confirmada
      && this.p.control_documentacion
           .filter(d => d.origen === 'beca')
           .every(d => d.estado === 'aceptado');
  }

  get puedeRechazarInscripcion(): boolean {
    return this.auth.hasPermiso('alumnos.retirar_administrativo') && this.p.estado === 'postulante';
  }

  get puedeMarcarCarpetaFisica(): boolean {
    return this.auth.hasPermiso('documentos.revisar');
  }

  escalaCarpetaFisica(): EscalaPlazoCarpetaFisica {
    return escalaPlazoCarpetaFisica(this.p.dias_restantes_carpeta_fisica ?? 0, this.p.dias_totales_plazo_carpeta_fisica ?? 0);
  }

  fechaLimiteCarpetaFisica(): string {
    const fecha = this.p.fecha_limite_carpeta_fisica;
    if (!fecha) return '';
    return new Date(fecha + 'T00:00:00').toLocaleDateString('es-BO');
  }

  get puedeRechazarBeca(): boolean {
    return this.auth.hasPermiso('alumnos.confirmar_inscripcion_beca')
      && !!this.p.id_tipo_descuento && !this.p.beca_confirmada
      && (this.p.estado === 'postulante' || this.p.estado === 'observado');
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
          // Solo se marcan como aceptados los docs que el backend realmente aprobó
          // (filtrados por origen según el permiso del usuario) — no todos los `aprobables`
          // locales, porque un usuario con un solo permiso (ej. aprobar_beca) nunca toca
          // los docs de origen='inscripcion' aunque estén pendientes en la misma lista.
          const aprobadosPorBackend = new Map(respuesta.map(r => [r.id_control_documentacion, r]));
          for (const d of this.p.control_documentacion) {
            const r = aprobadosPorBackend.get(d.id_control_documentacion);
            if (r) {
              d.estado = 'aceptado';
              d.revisado_por = r.revisado_por ?? d.revisado_por;
              d.revisado_por_id_usuario = r.revisado_por_id_usuario ?? d.revisado_por_id_usuario;
              d.fecha_revision = r.fecha_revision ?? d.fecha_revision;
            }
          }
          this.seleccionados.set(new Set());
          this.aprobandoTodo.set(false);
          this.recalcProgress();
          this.cdr.detectChanges();
          this.snackbar.open(
            `Documentación aprobada (${respuesta.length} documento${respuesta.length === 1 ? '' : 's'})`,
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
  }

  procederInscripcion(): void {
    if (this.p.id_tipo_descuento && !this.p.beca_confirmada) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        width: '420px',
        data: {
          titulo: 'Beca sin resolver',
          mensaje: 'La beca de este alumno todavía no fue confirmada ni rechazada. ¿Seguro que querés proceder solo con la inscripción?',
          color: 'warn',
        },
      });
      ref.afterClosed().subscribe(ok => { if (ok) this._procederInscripcion(); });
      return;
    }
    this._procederInscripcion();
  }

  private _procederInscripcion(): void {
    this.service.confirmar(this.p.id_detalle_programa_alumno, 'inscripcion')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.p.estado = 'inscrito';
          this.p.inscripcion_confirmada = true;
          this.cdr.detectChanges();
          this.snackbar.open('Inscripción confirmada', 'Cerrar', { duration: 2500 });
        },
        error: err => this.snackbar.open(err.error?.detail || 'Error al confirmar la inscripción', 'Cerrar', { duration: 4000 }),
      });
  }

  procederBeca(): void {
    this.service.confirmar(this.p.id_detalle_programa_alumno, 'beca')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.p.beca_confirmada = true;
          this.cdr.detectChanges();
          this.snackbar.open('Beca confirmada', 'Cerrar', { duration: 2500 });
        },
        error: err => this.snackbar.open(err.error?.detail || 'Error al confirmar la beca', 'Cerrar', { duration: 4000 }),
      });
  }

  abrirRechazoInscripcion(): void {
    if (!this.p.alumno) return;
    const ref = this.dialog.open(RetirarAdministrativoDialogComponent, {
      width: '560px',
      autoFocus: false,
      data: { item: { id_detalle_programa_alumno: this.p.id_detalle_programa_alumno, alumno: this.p.alumno } },
    });
    ref.afterClosed().subscribe(ok => {
      if (ok) this.dialogRef.close(this.p);
    });
  }

  abrirRechazoBeca(): void {
    const ref = this.dialog.open(RechazarBecaDialogComponent, {
      width: '480px',
      autoFocus: false,
      data: { idDetalle: this.p.id_detalle_programa_alumno },
    });
    ref.afterClosed().subscribe((ok: boolean) => {
      if (ok) {
        this.p.id_tipo_descuento = null;
        this.p.descuento_aplicado = 0;
        this.p.beca_confirmada = false;
        for (const d of this.p.control_documentacion) {
          if (d.origen === 'beca' && (d.estado === 'pendiente' || d.estado === 'entregado')) {
            d.estado = 'rechazado';
          }
        }
        this.recalcProgress();
        this.cdr.detectChanges();
      }
    });
  }

  toggleCarpetaFisica(): void {
    const nuevoValor = !this.p.carpeta_fisica_recibida;
    this.service.marcarCarpetaFisica(this.p.id_detalle_programa_alumno, nuevoValor)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.p.carpeta_fisica_recibida = nuevoValor;
          this.cdr.detectChanges();
          this.snackbar.open(
            nuevoValor ? 'Carpeta física marcada como recibida' : 'Carpeta física marcada como no recibida',
            'Cerrar', { duration: 2000 },
          );
        },
        error: err => this.snackbar.open(err.error?.detail || 'Error al actualizar la carpeta física', 'Cerrar', { duration: 3000 }),
      });
  }

  close(): void {
    this.dialogRef.close(this.p);
  }
}
