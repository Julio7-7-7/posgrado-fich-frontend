import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { QuillEditorComponent } from 'ngx-quill';
import type Quill from 'quill';

import { CompromisoPagoService } from '../../services/compromiso-pago.service';
import { CampoFusionMenuComponent } from '../../components/campo-fusion-menu/campo-fusion-menu';
import { HistorialVersionesDialogComponent } from '../../components/historial-versiones-dialog/historial-versiones-dialog';
import { AnularCompromisoDialog } from '../../components/anular-compromiso-dialog/anular-compromiso-dialog';
import { CompromisoPago } from '../../models/compromiso-pago.model';
import { extraerMensajeError } from '../../../../core/utils/error-utils';
import { PrintCompromisoPagoComponent } from '../../../imprimibles/compromiso-pago/print-compromiso-pago';

/** Página única para generar (desde un id_detalle_programa_alumno, ruta
 * /compromisos-pago/generar/:idDetalle) y editar (desde un id_compromiso_pago
 * ya existente, ruta /compromisos-pago/:id) un compromiso de pago — mismo
 * editor Quill + campos de fusión en los dos casos, solo cambia si el
 * guardar hace POST o PATCH (Regla ponytail: evitar 2 páginas casi idénticas). */
@Component({
  selector: 'app-compromiso-editor',
  standalone: true,
  imports: [
    CommonModule, RouterModule, FormsModule, MatButtonModule, MatIconModule,
    MatDialogModule, MatSnackBarModule, MatProgressSpinnerModule,
    QuillEditorComponent, CampoFusionMenuComponent, PrintCompromisoPagoComponent,
  ],
  templateUrl: './compromiso-editor.html',
  styleUrl: './compromiso-editor.css',
})
export class CompromisoEditorComponent implements OnInit {
  private service = inject(CompromisoPagoService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  private quill: Quill | null = null;

  modoGenerar = signal(true);
  idDetalleProgramaAlumno = signal<number | null>(null);
  idCompromisoPago = signal<number | null>(null);
  idPlantillaOrigen = signal<number | null>(null);
  compromiso = signal<CompromisoPago | null>(null);

  cargando = signal(true);
  guardando = signal(false);
  exportando = signal(false);

  /** El contenido a precargar puede llegar (HTTP) antes o después de que
   * Quill termine de inicializarse — se guarda acá y se pega apenas los dos
   * estén listos, desde cualquiera de los dos lados. */
  private contenidoPendiente: string | null = null;
  private contenidoYaPegado = false;

  private establecerContenidoInicial(html: string | null): void {
    this.contenidoPendiente = html;
    this.intentarPegarContenido();
  }

  private intentarPegarContenido(): void {
    if (this.contenidoYaPegado || !this.quill || this.contenidoPendiente === null) return;
    this.quill.clipboard.dangerouslyPasteHTML(this.contenidoPendiente);
    this.contenidoYaPegado = true;
  }

  ngOnInit(): void {
    const idDetalle = this.route.snapshot.paramMap.get('idDetalle');
    const id = this.route.snapshot.paramMap.get('id');

    if (idDetalle) {
      this.modoGenerar.set(true);
      this.idDetalleProgramaAlumno.set(Number(idDetalle));
      this.service.contextoMerge(Number(idDetalle)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: contexto => {
          if (contexto.id_compromiso_pago_existente) {
            this.router.navigate(['/compromisos-pago', contexto.id_compromiso_pago_existente], { replaceUrl: true });
            return;
          }
          this.idPlantillaOrigen.set(contexto.id_plantilla_sugerida);
          this.establecerContenidoInicial(contexto.contenido_sugerido ?? '');
          this.cargando.set(false);
        },
        error: () => {
          this.cargando.set(false);
          this.snackbar.open('No se pudo cargar el contexto de la inscripción', 'Cerrar', { duration: 4000 });
        },
      });
      return;
    }

    this.modoGenerar.set(false);
    this.idCompromisoPago.set(Number(id));
    this.cargarCompromiso();
  }

  private cargarCompromiso(): void {
    this.service.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: lista => {
        const encontrado = lista.find(c => c.id_compromiso_pago === this.idCompromisoPago());
        if (encontrado) {
          this.compromiso.set(encontrado);
          this.contenidoYaPegado = false;
          this.establecerContenidoInicial(encontrado.contenido_html);
        }
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.snackbar.open('No se pudo cargar el compromiso de pago', 'Cerrar', { duration: 4000 });
      },
    });
  }

  onEditorCreated(quill: Quill): void {
    this.quill = quill;
    this.intentarPegarContenido();
  }

  insertarCampo(token: string): void {
    if (!this.quill) return;
    const texto = `{{${token}}}`;
    const seleccion = this.quill.getSelection(true);
    const indice = seleccion ? seleccion.index : this.quill.getLength();
    this.quill.insertText(indice, texto, { background: '#fde68a' });
    this.quill.setSelection(indice + texto.length, 0);
  }

  get esAnulado(): boolean {
    return this.compromiso()?.estado === 'anulado';
  }

  guardar(): void {
    if (!this.quill) return;
    const contenidoHtml = this.quill.root.innerHTML;
    this.guardando.set(true);

    const peticion = this.modoGenerar()
      ? this.service.crear(this.idDetalleProgramaAlumno()!, contenidoHtml, this.idPlantillaOrigen())
      : this.service.editar(this.idCompromisoPago()!, contenidoHtml);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: compromiso => {
        this.guardando.set(false);
        this.snackbar.open('Compromiso de pago guardado', 'OK', { duration: 3000 });
        this.router.navigate(['/compromisos-pago', compromiso.id_compromiso_pago]);
      },
      error: err => {
        this.guardando.set(false);
        this.snackbar.open(extraerMensajeError(err, 'Error al guardar'), 'Cerrar', { duration: 4000 });
      },
    });
  }

  verHistorial(): void {
    const id = this.idCompromisoPago();
    if (!id) return;
    this.dialog.open(HistorialVersionesDialogComponent, { width: '680px', data: { idCompromisoPago: id } });
  }

  anular(): void {
    const compromiso = this.compromiso();
    if (!compromiso) return;
    const ref = this.dialog.open(AnularCompromisoDialog, {
      width: '480px',
      data: { idCompromisoPago: compromiso.id_compromiso_pago, alumnoNombre: compromiso.alumno_nombre },
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(resultado => {
      if (resultado) {
        this.snackbar.open('Compromiso de pago anulado', 'OK', { duration: 3000 });
        this.cargarCompromiso();
      }
    });
  }

  imprimir(): void {
    window.print();
  }

  exportarWord(): void {
    const id = this.idCompromisoPago();
    if (!id) return;
    this.exportando.set(true);
    this.service.exportarWord(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: blob => {
        this.exportando.set(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `compromiso-pago-${id}.docx`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.exportando.set(false);
        this.snackbar.open('Error al exportar a Word', 'Cerrar', { duration: 4000 });
      },
    });
  }
}
