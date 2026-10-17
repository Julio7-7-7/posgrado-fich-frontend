import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { UploadBoxComponent } from '../../../../shared/components/upload-box/upload-box';
import { ContratacionService } from '../../services/contratacion.service';
import { DocContratacionService } from '../../services/doc-contratacion.service';
import { DetalleService } from '../../../detalle-programa-modulo/services/detalle.service';
import { ContratacionDocente, ControlDocContratacion } from '../../models/contratacion.model';
import { DetalleProgramaModulo } from '../../../detalle-programa-modulo/models/detalle.model';
import { nombreCompleto } from '../../../../core/utils/nombre-utils';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-contratacion-detalle',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatButtonModule, MatIconModule, MatCardModule,
    MatSnackBarModule, MatProgressSpinnerModule, MatDialogModule, MatTooltipModule,
    MatProgressBarModule, MatFormFieldModule, MatInputModule, UploadBoxComponent,
  ],
  templateUrl: './contratacion-detalle.html',
  styleUrl: './contratacion-detalle.css',
})
export class ContratacionDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(ContratacionService);
  private docService = inject(DocContratacionService);
  private detalleService = inject(DetalleService);
  private dialog = inject(MatDialog);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private navBack = inject(NavigationBackService);
  private auth = inject(AuthService);

  nombreCompleto = nombreCompleto;

  canEditar = computed(() => this.auth.hasPermiso('contrataciones.editar'));

  contratacion = signal<ContratacionDocente | null>(null);
  documentos = signal<ControlDocContratacion[]>([]);
  detalle = signal<DetalleProgramaModulo | null>(null);
  loading = signal(true);
  subiendo = signal<'ninguno' | 'file-read' | 'subiendo' | 'completado'>('ninguno');
  uploadingDocId = signal<number | null>(null);
  pendingFile = signal<File | null>(null);
  pendingFileName = signal('');
  pendingFileSize = signal('');
  pendingDocId = signal<number | null>(null);
  error = signal<string | null>(null);
  montoEditando = signal(false);
  montoInput = signal<number | null>(null);
  codigoOfertaEditando = signal(false);
  codigoOfertaInput = signal<string | null>(null);
  guardandoDocId = signal<number | null>(null);
  citeDrafts = signal<Record<number, string>>({});
  /** Documentos 'aceptado' que el usuario reabrió a mano (para reemplazar el
      archivo) — todo lo demás se expande/colapsa solo, según docActivo(). */
  docsExpandidosManual = signal<Set<number>>(new Set());

  contratacionId = 0;

  truncada = computed(() => this.contratacion()?.estado === 'truncado');
  bloqueada = computed(() => {
    const estado = this.contratacion()?.estado;
    return estado === 'truncado' || estado === 'formalizado';
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.router.navigate(['/contrataciones']);
      return;
    }
    this.contratacionId = +id;
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.loading.set(true);
    this.error.set(null);

    this.service.getById(this.contratacionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => {
        this.contratacion.set(c);
        this.cargarDetalle(c.id_detalle_modulo);
        this.cargarDocumentos();
      },
      error: () => {
        this.error.set('No se pudo cargar la contratación');
        this.loading.set(false);
      },
    });
  }

  private cargarDetalle(id: number): void {
    this.detalleService.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (d) => {
        this.detalle.set(d);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  private cargarDocumentos(): void {
    this.docService.getAll(this.contratacionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (docs: ControlDocContratacion[]) => {
        this.documentos.set(docs);
      },
    });
  }

  private actualizarDocLocal(doc: ControlDocContratacion): void {
    this.documentos.update(docs => {
      const idx = docs.findIndex(d => d.id_control_doc_contratacion === doc.id_control_doc_contratacion);
      if (idx >= 0) {
        const copy = [...docs];
        copy[idx] = doc;
        return copy;
      }
      return [...docs, doc];
    });
  }

  citeValorActual(doc: ControlDocContratacion): string {
    const draft = this.citeDrafts()[doc.id_control_doc_contratacion];
    return draft !== undefined ? draft : (doc.numero_cite ?? '');
  }

  onCiteInput(doc: ControlDocContratacion, valor: string): void {
    this.citeDrafts.update(d => ({ ...d, [doc.id_control_doc_contratacion]: valor }));
  }

  puedeAceptar(doc: ControlDocContratacion): boolean {
    return this.citeValorActual(doc).trim().length > 0;
  }

  private refrescarContratacion(): void {
    this.service.getById(this.contratacionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (c) => this.contratacion.set(c),
    });
  }

  /** true si hay un archivo elegido (todavía no subido al servidor) para este
      documento — aceptarDoc() lo sube como parte de la misma acción. */
  tienePendiente(doc: ControlDocContratacion): boolean {
    return this.pendingDocId() === doc.id_control_doc_contratacion && !!this.pendingFile();
  }

  aceptarDoc(doc: ControlDocContratacion): void {
    const cite = this.citeValorActual(doc).trim();
    if (!cite) {
      this.snackbar.open('Ingresá el número de documento antes de aceptar', 'Cerrar', { duration: 3000 });
      return;
    }

    if (this.tienePendiente(doc)) {
      this.subirPendiente(doc, () => this.confirmarAceptacion(doc, cite));
    } else {
      this.confirmarAceptacion(doc, cite);
    }
  }

  private confirmarAceptacion(doc: ControlDocContratacion, cite: string): void {
    this.guardandoDocId.set(doc.id_control_doc_contratacion);
    this.docService.actualizarEstado(doc.id_control_doc_contratacion, { estado: 'aceptado', numero_cite: cite })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (actualizado) => {
          this.actualizarDocLocal(actualizado);
          this.guardandoDocId.set(null);
          this.refrescarContratacion();
        },
        error: (err) => {
          this.guardandoDocId.set(null);
          this.snackbar.open(err.error?.detail || 'Error al aceptar el documento', 'Cerrar', { duration: 4000 });
        },
      });
  }

  rechazarDoc(doc: ControlDocContratacion): void {
    this.guardandoDocId.set(doc.id_control_doc_contratacion);
    this.docService.actualizarEstado(doc.id_control_doc_contratacion, { estado: 'rechazado' })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (actualizado) => {
          this.actualizarDocLocal(actualizado);
          this.guardandoDocId.set(null);
        },
        error: (err) => {
          this.guardandoDocId.set(null);
          this.snackbar.open(err.error?.detail || 'Error al rechazar el documento', 'Cerrar', { duration: 4000 });
        },
      });
  }

  guardarNota(doc: ControlDocContratacion, valor: string): void {
    if ((doc.notas ?? '') === valor) return;
    this.docService.actualizarEstado(doc.id_control_doc_contratacion, { notas: valor })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (actualizado) => this.actualizarDocLocal(actualizado),
        error: (err) => this.snackbar.open(err.error?.detail || 'Error al guardar el comentario', 'Cerrar', { duration: 4000 }),
      });
  }

  guardarCite(doc: ControlDocContratacion, valor: string): void {
    if ((doc.numero_cite ?? '') === valor) return;
    this.docService.actualizarEstado(doc.id_control_doc_contratacion, { numero_cite: valor })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (actualizado) => this.actualizarDocLocal(actualizado),
        error: (err) => this.snackbar.open(err.error?.detail || 'Error al guardar el número de documento', 'Cerrar', { duration: 4000 }),
      });
  }

  private readonly formatosPermitidos = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];

  onFileSelected(file: File, docId: number): void {
    if (!this.formatosPermitidos.includes(file.type)) {
      this.snackbar.open('Formato no soportado. Use jpg, png, gif, webp o PDF', 'Cerrar', { duration: 4000 });
      return;
    }

    this.pendingFile.set(file);
    this.pendingFileName.set(file.name);
    this.pendingFileSize.set(this.formatSize(file.size));
    this.pendingDocId.set(docId);
  }

  /** Sube el archivo elegido para `doc` y recién después ejecuta `luego` —
      fusiona "subir" + la acción que corresponda (aceptar) en un solo click,
      en vez de exigir un botón "Subir" intermedio. */
  private subirPendiente(doc: ControlDocContratacion, luego: () => void): void {
    const file = this.pendingFile();
    const docId = this.pendingDocId();
    if (!file || !docId) { luego(); return; }

    this.uploadingDocId.set(docId);
    this.guardandoDocId.set(docId);
    this.subiendo.set('subiendo');

    this.docService.subirDocumento(docId, file).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado) => {
        this.actualizarDocLocal(actualizado);
        this.pendingFile.set(null);
        this.pendingFileName.set('');
        this.pendingFileSize.set('');
        this.pendingDocId.set(null);
        this.subiendo.set('ninguno');
        this.uploadingDocId.set(null);
        luego();
      },
      error: (err) => {
        this.subiendo.set('ninguno');
        this.uploadingDocId.set(null);
        this.guardandoDocId.set(null);
        this.snackbar.open(err.error?.detail || 'Error al subir documento', 'Cerrar', { duration: 4000 });
      },
    });
  }

  /** Reemplazar el PDF de un documento ya subido (activo o aceptado reabierto)
      sube de una — no hay un botón "aceptar" natural con el que fusionarlo
      acá, así que el pick ya dispara la subida. */
  subirReemplazo(file: File, doc: ControlDocContratacion): void {
    if (!this.formatosPermitidos.includes(file.type)) {
      this.snackbar.open('Formato no soportado. Use jpg, png, gif, webp o PDF', 'Cerrar', { duration: 4000 });
      return;
    }
    this.uploadingDocId.set(doc.id_control_doc_contratacion);
    this.subiendo.set('subiendo');
    this.docService.subirDocumento(doc.id_control_doc_contratacion, file).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado) => {
        this.actualizarDocLocal(actualizado);
        this.subiendo.set('completado');
        this.snackbar.open('Documento reemplazado correctamente', 'OK', { duration: 3000 });
        setTimeout(() => {
          this.subiendo.set('ninguno');
          this.uploadingDocId.set(null);
        }, 800);
      },
      error: (err) => {
        this.subiendo.set('ninguno');
        this.uploadingDocId.set(null);
        this.snackbar.open(err.error?.detail || 'Error al subir documento', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cancelUpload(): void {
    this.pendingFile.set(null);
    this.pendingFileName.set('');
    this.pendingFileSize.set('');
    this.pendingDocId.set(null);
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  irADocente(id: number): void {
    this.router.navigate(['/docentes', id]);
  }

  irAModulo(d: DetalleProgramaModulo | null): void {
    if (!d) return;
    this.router.navigate([
      '/programas', d.id_programa,
      'versiones', d.id_programa_version,
      'ediciones', d.id_programa_version_edicion,
      'modulos',
    ], { queryParams: { destacar: d.id_detalle_programa_modulo } });
  }

  truncar(): void {
    const c = this.contratacion();
    if (!c) return;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: 'Truncar contratación',
        mensaje: `¿Está seguro? Los documentos subidos quedarán como historial y podrá iniciar una nueva contratación para este módulo.`,
      },
    });

    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado) => {
      if (confirmado) {
        this.service.truncar(this.contratacionId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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

  editarMonto(): void {
    this.montoInput.set(this.contratacion()?.monto ?? null);
    this.montoEditando.set(true);
  }

  cancelarMontoEdit(): void {
    this.montoEditando.set(false);
    this.montoInput.set(null);
  }

  guardarMonto(): void {
    const nuevo = this.montoInput();
    if (!this.contratacion()) return;
    this.service.update(this.contratacionId, { monto: nuevo }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.snackbar.open('Monto actualizado', 'OK', { duration: 2000 });
        this.montoEditando.set(false);
        this.cargarDatos();
      },
      error: (err) => {
        this.snackbar.open(err.error?.detail || 'Error al actualizar monto', 'Cerrar', { duration: 4000 });
      },
    });
  }

  editarCodigoOferta(): void {
    this.codigoOfertaInput.set(this.contratacion()?.codigo_oferta ?? null);
    this.codigoOfertaEditando.set(true);
  }

  cancelarCodigoOfertaEdit(): void {
    this.codigoOfertaEditando.set(false);
    this.codigoOfertaInput.set(null);
  }

  guardarCodigoOferta(): void {
    if (!this.contratacion()) return;
    const nuevo = (this.codigoOfertaInput() ?? '').trim() || null;
    this.service.update(this.contratacionId, { codigo_oferta: nuevo }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.snackbar.open('Código de oferta actualizado', 'OK', { duration: 2000 });
        this.codigoOfertaEditando.set(false);
        this.cargarDatos();
      },
      error: (err) => {
        this.snackbar.open(err.error?.detail || 'Error al actualizar el código de oferta', 'Cerrar', { duration: 4000 });
      },
    });
  }

  volver(): void {
    this.navBack.retornar(['/contrataciones']);
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      pendiente: 'Pendiente',
      formalizado: 'Formalizado',
      truncado: 'Truncado',
    };
    return map[estado] ?? estado;
  }

  docEstadoLabel(estado: string): string {
    const map: Record<string, string> = {
      pendiente: 'Pendiente',
      entregado: 'Entregado',
      aceptado: 'Aceptado',
      rechazado: 'Rechazado',
    };
    return map[estado] ?? estado;
  }

  totalDocs = computed(() => this.documentos().length);

  progresoGlobal = computed(() => {
    const total = this.totalDocs();
    if (total === 0) return 0;
    const completados = this.documentos().filter(d => d.estado === 'aceptado').length;
    return Math.round((completados / total) * 100);
  });

  hayDocumentos = computed(() => this.documentos().length > 0);

  /** Primer documento no aceptado en el orden en que vienen del backend — el
      único que se trabaja a la vez (subir en orden, ver AGENTS.md). Null
      cuando ya está todo aceptado. */
  docActivo = computed(() => this.documentos().find(d => d.estado !== 'aceptado') ?? null);

  esDocActivo(doc: ControlDocContratacion): boolean {
    return this.docActivo()?.id_control_doc_contratacion === doc.id_control_doc_contratacion;
  }

  /** Aceptados: colapsados por default, pero el usuario los puede reabrir
      (reemplazar archivo). El activo: siempre abierto, sin toggle. El resto
      (todavía no les toca el turno): siempre cerrado, sin opción a abrir. */
  docExpandido(doc: ControlDocContratacion): boolean {
    if (doc.estado === 'aceptado') return this.docsExpandidosManual().has(doc.id_control_doc_contratacion);
    return this.esDocActivo(doc);
  }

  toggleDoc(doc: ControlDocContratacion): void {
    if (doc.estado !== 'aceptado') return;
    this.docsExpandidosManual.update(set => {
      const next = new Set(set);
      if (next.has(doc.id_control_doc_contratacion)) next.delete(doc.id_control_doc_contratacion);
      else next.add(doc.id_control_doc_contratacion);
      return next;
    });
  }

  protected readonly urlPdf = (ruta: string | null) => this.docService.urlPdf(ruta);
}
