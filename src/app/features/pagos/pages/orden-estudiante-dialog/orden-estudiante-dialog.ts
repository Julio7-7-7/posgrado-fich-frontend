import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { OrdenPagoService } from '../../services/orden-pago.service';
import { OrdenPagoResponse } from '../../models/orden-pago.model';
import { LOGO_UAGRM, LOGO_UPGC } from '../../../../core/utils/imagenes';

export interface OrdenEstudianteData {
  idDetalleProgramaAlumno: number;
  alumnoNombre: string;
  programaNombre: string;
  edicionLabel: string;
  matriculaPendiente: boolean;
  precioMatricula: number;
  modulosPendientes: { nombre: string; sigla: string; orden: number; precio: number }[];
  totalEsperado: number;
  totalPagado: number;
}

@Component({
  selector: 'app-orden-estudiante-dialog',
  standalone: true,
  imports: [
    CommonModule, MatDialogModule, MatButtonModule,
    MatIconModule, MatTooltipModule, MatSnackBarModule, MatProgressSpinnerModule,
  ],
  template: `
    <div class="dialog-header">
      <div class="header-icon" style="background: linear-gradient(135deg, #15803d, #166534)">
        <mat-icon>receipt_long</mat-icon>
      </div>
      <div>
        <h2>Orden de Pago</h2>
        <p class="header-sub">{{ data.programaNombre }} — {{ data.edicionLabel }}</p>
      </div>
    </div>

    <mat-dialog-content>
      <div class="fin-summary">
        <div class="fin-row">
          <span class="fin-label">Total del programa</span>
          <span class="fin-value">Bs {{ fmt(data.totalEsperado) }}</span>
        </div>
        <div class="fin-row">
          <span class="fin-label">Ya pagado</span>
          <span class="fin-value pagado">Bs {{ fmt(data.totalPagado) }}</span>
        </div>
        <div class="fin-row total">
          <span class="fin-label">Saldo pendiente</span>
          <span class="fin-value">Bs {{ fmt(saldoPendiente()) }}</span>
        </div>
      </div>

      @if (ordenActiva(); as ord) {
        <div class="orden-activa-view">
          <div class="orden-activa">
            <mat-icon>receipt</mat-icon>
            <div>
              <strong>{{ ord.numero }}</strong>
              <p>Emitida el {{ fechaDisplay(ord.fecha_emision) }} por Bs {{ fmt(ord.monto_total) }}.</p>
            </div>
          </div>

          <div class="print-resumen resumen-export">
            <div class="print-resumen-head">
              <span>Contenido de la orden</span>
              <span class="print-resumen-estado">Pendiente de cobro</span>
            </div>
            @for (item of ord.items; track $index) {
              <div class="print-resumen-row">
                <span>{{ item.concepto }}</span>
                <span class="print-resumen-monto">{{ fmt(item.monto) }} Bs</span>
              </div>
            }
            <div class="print-resumen-row total">
              <span>TOTAL</span>
              <span class="print-resumen-monto">{{ fmt(ord.monto_total) }} Bs</span>
            </div>
          </div>

          <div class="orden-aviso">
            <mat-icon>info</mat-icon>
            <div>
              <strong>Solo se puede imprimir</strong>
              <p>Presentá esta orden en caja y aboná. No podés generar otra hasta que la administración registre el cobro. Si la orden tiene un error, contactá a administración para anularla y emitir una nueva.</p>
            </div>
          </div>

          <div class="print-note">
            La impresión se hace desde el navegador o desde el celular (opción "Imprimir" / compartir). Si no sale correctamente, guardá esta pantalla y mostrala en caja.
          </div>
        </div>
      } @else if (data.modulosPendientes.length === 0 && !data.matriculaPendiente) {
        <div class="empty-state">
          <mat-icon>check_circle</mat-icon>
          <p>No hay conceptos pendientes de pago.</p>
        </div>
      } @else {
        @if (bloqueoBeca()) {
          <div class="orden-beca-bloqueo">
            <mat-icon>gpp_maybe</mat-icon>
            <div>
              <strong>Documentos de la beca en revisión</strong>
              <p>No podés generar la orden de pago hasta que la administración apruebe: {{ listaDocBeca() }}.</p>
            </div>
          </div>
        }

        <div class="modules-section">
          <h4>Conceptos a incluir</h4>

          @if (data.matriculaPendiente) {
            <div class="module-row matricula">
              <div class="module-info">
                <mat-icon>school</mat-icon>
                <span class="module-name">Matrícula</span>
              </div>
              <span class="module-price">Bs {{ fmt(data.precioMatricula) }}</span>
            </div>
          }

          <div class="modules-stepper">
            <span class="stepper-label">Cuotas a incluir:</span>
            <div class="stepper-controls">
              <button mat-icon-button (click)="decModules()" [disabled]="cantidadModulos() === 0" type="button">
                <mat-icon>remove</mat-icon>
              </button>
              <span class="stepper-value">{{ cantidadModulos() }} / {{ data.modulosPendientes.length }}</span>
              <button mat-icon-button (click)="incModules()" [disabled]="cantidadModulos() >= data.modulosPendientes.length" type="button">
                <mat-icon>add</mat-icon>
              </button>
            </div>
          </div>

          @if (cantidadModulos() > 0) {
            <div class="modules-preview">
              @for (mod of modulosIncluidos(); track mod.orden) {
                <div class="preview-item">
                  <span class="preview-sigla">{{ mod.sigla }}</span>
                  <span class="preview-name">{{ mod.nombre }}</span>
                  <span class="preview-price">Bs {{ fmt(mod.precio) }}</span>
                </div>
              }
            </div>
          }
        </div>

        @if (cantidadModulos() > 0 || data.matriculaPendiente) {
          <div class="preview-section">
            <div class="preview-row total">
              <span>Total a pagar</span>
              <span class="preview-monto">Bs {{ fmt(montoPreview()) }}</span>
            </div>
          </div>
        }

        <p class="print-hint">
          <mat-icon>print</mat-icon>
          Al generar la orden vas a poder imprimirla para presentarla en caja.
        </p>
      }
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cerrar()">{{ ordenActiva() ? 'Cerrar' : 'Cancelar' }}</button>
      @if (ordenActiva()) {
        <button mat-flat-button color="primary" type="button" (click)="imprimir()">
          <mat-icon>print</mat-icon> Imprimir
        </button>
      } @else if (!ordenActiva() && (data.modulosPendientes.length > 0 || data.matriculaPendiente)) {
        <button
          mat-flat-button
          color="primary"
          [disabled]="creando() || bloqueoBeca()"
          (click)="emitir()">
          @if (creando()) {
            <mat-spinner diameter="18"></mat-spinner>
          } @else {
            Generar Orden
          }
        </button>
      }
    </mat-dialog-actions>

    @if (ordenActiva(); as ord) {
      <div class="print-area">
        <div class="print-doc">
          <div class="op-encabezado">
            <img [src]="LOGO_UAGRM" class="op-logo op-logo-izq" alt="UAGRM">
            <div class="op-titulo">
              <p>Universidad Autónoma Gabriel René Moreno</p>
              <p>Facultad Integral del Chaco</p>
              <h2>Unidad de Postgrado Chaco</h2>
              <p class="op-subtitle">Orden de Pago · {{ ord.numero }}</p>
            </div>
            <img [src]="LOGO_UPGC" class="op-logo op-logo-der" alt="Unidad de Postgrado Chaco">
          </div>

          <hr class="op-separador">

          <div class="op-datos">
            <div class="op-fila">
              <span class="op-etiqueta">Alumno:</span>
              <span class="op-valor">{{ alumnoNombre(ord) }}</span>
            </div>
            <div class="op-fila">
              <span class="op-etiqueta">Registro o C.I.:</span>
              <span class="op-valor">{{ registroOci(ord) }}</span>
            </div>
            <div class="op-fila">
              <span class="op-etiqueta">Fecha:</span>
              <span class="op-valor">{{ fechaPorExtenso(ord.fecha_emision) }}</span>
            </div>
            <div class="op-fila">
              <span class="op-etiqueta">Concepto:</span>
              <span class="op-valor">{{ conceptoResumen(ord) }}</span>
            </div>
          </div>

          <div class="op-total">
            Total: Bs {{ fmt(ord.monto_total) }}
          </div>

          <div class="op-imagen">
            <img [src]="LOGO_UPGC" alt="Unidad de Postgrado Chaco">
          </div>

          <p class="op-mensaje">
            Esta orden de pago debe ser presentada en Caja de la FICH, luego el <b>RECIBO DE PAGO</b>
            entregar en la UPG para su respectivo control y archivo.
          </p>

          <div class="print-footer">
            <div class="print-firma">Firma y sello de caja</div>
            <div class="print-firma">Firma del alumno</div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .dialog-header {
      display: flex; align-items: center; gap: 14px;
      padding: 20px 24px 12px;
    }
    .header-icon {
      width: 44px; height: 44px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      color: white; flex-shrink: 0;
    }
    .dialog-header h2 { margin: 0; font-size: 1.15rem; font-weight: 600; }
    .header-sub { margin: 2px 0 0; font-size: 0.8rem; color: var(--fich-text-secondary); }

    mat-dialog-content { padding: 0 24px 16px; min-width: 440px; max-height: 480px; }

    .fin-summary {
      background: var(--fich-bg-subtle); border-radius: 10px;
      padding: 12px 14px; margin-bottom: 16px;
    }
    .fin-row {
      display: flex; justify-content: space-between; align-items: center;
      padding: 4px 0; font-size: 0.85rem;
    }
    .fin-row.total {
      border-top: 1px solid var(--fich-border); margin-top: 6px; padding-top: 8px;
      font-weight: 600;
    }
    .fin-label { color: var(--fich-text-secondary); }
    .fin-value { font-variant-numeric: tabular-nums; }
    .fin-value.pagado { color: #15803d; }

    .orden-activa-view { display: flex; flex-direction: column; gap: 12px; }

    .orden-activa {
      display: flex; align-items: flex-start; gap: 10px;
      background: #eff6ff; border-radius: 10px; padding: 12px 14px;
      color: #1e40af; font-size: 0.85rem;
    }
    .orden-activa mat-icon { color: #3b82f6; margin-top: 2px; }
    .orden-activa p { margin: 4px 0 0; font-size: 0.8rem; opacity: 0.85; }

    .resumen-export {
      border: 1px solid var(--fich-border); border-radius: 10px;
      overflow: hidden; background: #fff;
    }
    .print-resumen-head {
      display: flex; justify-content: space-between; align-items: center;
      padding: 10px 14px; font-size: 0.78rem; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.06em;
      color: var(--fich-text-secondary);
      background: var(--fich-bg-subtle);
      border-bottom: 1px solid var(--fich-border-light);
    }
    .print-resumen-estado {
      font-weight: 600; color: #b45309;
    }
    .print-resumen-row {
      display: flex; justify-content: space-between; align-items: center;
      padding: 8px 14px; font-size: 0.82rem;
      border-bottom: 1px solid var(--fich-border-light);
    }
    .print-resumen-row:last-child { border-bottom: none; }
    .print-resumen-row.total { font-weight: 700; }
    .print-resumen-monto { font-variant-numeric: tabular-nums; color: var(--fich-text-secondary); }
    .print-resumen-row.total .print-resumen-monto { color: #15803d; }

    .orden-aviso {
      display: flex; align-items: flex-start; gap: 10px;
      background: #fff7ed; border: 1px solid #fdba7426; border-radius: 10px;
      padding: 12px 14px; color: #92400e; font-size: 0.82rem;
    }
    .orden-aviso mat-icon { color: #d97706; margin-top: 2px; }
    .orden-aviso p { margin: 4px 0 0; line-height: 1.5; }

    .orden-beca-bloqueo {
      display: flex; align-items: flex-start; gap: 10px;
      background: #fff7ed; border: 1px solid #fdba7426; border-radius: 10px;
      padding: 12px 14px; color: #92400e; font-size: 0.82rem;
      margin-bottom: 14px;
    }
    .orden-beca-bloqueo mat-icon { color: #d97706; margin-top: 2px; }
    .orden-beca-bloqueo p { margin: 4px 0 0; line-height: 1.5; }

    .print-note {
      font-size: 0.75rem; color: var(--fich-text-muted);
      text-align: center; line-height: 1.5;
    }

    .empty-state {
      display: flex; flex-direction: column; align-items: center;
      gap: 6px; padding: 20px 0; color: var(--fich-text-secondary);
    }
    .empty-state mat-icon { color: #047857; font-size: 28px; width: 28px; height: 28px; }
    .empty-state p { margin: 0; font-size: 0.85rem; }

    .modules-section h4 {
      margin: 0 0 8px; font-size: 0.85rem; font-weight: 600;
      color: var(--fich-text-secondary);
    }
    .module-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 12px; border-radius: 8px;
    }
    .module-row.matricula { background: #f0fdf4; border: 1px solid #15803d22; }
    .module-info { display: flex; align-items: center; gap: 8px; }
    .module-info mat-icon { font-size: 18px; width: 18px; height: 18px; color: #15803d; }
    .module-name { font-size: 0.85rem; font-weight: 500; }
    .module-price { font-size: 0.8rem; color: var(--fich-text-secondary); font-variant-numeric: tabular-nums; }

    .modules-stepper {
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 0; border-bottom: 1px solid var(--fich-border-light);
    }
    .stepper-label { font-size: 0.85rem; color: var(--fich-text-secondary); }
    .stepper-controls { display: flex; align-items: center; gap: 4px; }
    .stepper-value {
      min-width: 48px; text-align: center; font-size: 0.95rem;
      font-weight: 600; font-variant-numeric: tabular-nums;
    }

    .modules-preview {
      margin-top: 8px; border-radius: 8px; overflow: hidden;
    }
    .preview-item {
      display: flex; align-items: center; gap: 8px;
      padding: 6px 10px; font-size: 0.82rem;
      border-bottom: 1px solid var(--fich-border-light);
    }
    .preview-item:last-child { border-bottom: none; }
    .preview-sigla {
      background: var(--fich-bg-subtle); padding: 2px 6px;
      border-radius: 4px; font-weight: 600; font-size: 0.75rem;
    }
    .preview-name { flex: 1; }
    .preview-price { font-variant-numeric: tabular-nums; color: var(--fich-text-secondary); }

    .preview-section {
      margin-top: 12px; border-top: 1px solid var(--fich-border);
      padding-top: 10px;
    }
    .preview-row {
      display: flex; justify-content: space-between; font-size: 0.9rem;
    }
    .preview-row.total { font-weight: 700; }
    .preview-monto { color: #15803d; font-variant-numeric: tabular-nums; }

    .print-hint {
      display: flex; align-items: center; gap: 6px;
      margin: 12px 0 0; padding: 8px 12px;
      font-size: 0.78rem; color: var(--fich-text-secondary);
      background: var(--fich-bg-subtle); border-radius: 8px;
    }
    .print-hint mat-icon { font-size: 15px; width: 15px; height: 15px; color: #15803d; }

    mat-dialog-actions { padding: 8px 24px 16px; gap: 8px; }

    /* ===== Impresión del documento (oculto en pantalla) ===== */
    .print-area { display: none; }

    @media print {
      .print-area { display: block !important; }

      .print-doc {
        padding: 10mm 14mm;
        color: #0f172a;
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 12px;
        line-height: 1.45;
      }

      .print-head {
        display: flex;
        align-items: center;
        gap: 14px;
        border-bottom: 3px double #0f172a;
        padding-bottom: 12px;
        margin-bottom: 16px;
      }

      .print-logo {
        width: 54px;
        height: 54px;
        border: 2px solid #0f172a;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        font-size: 13px;
        letter-spacing: 0.04em;
        flex: 0 0 auto;
      }

      .print-institucion {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        line-height: 1.4;
      }

      .print-sub {
        font-size: 10px;
        color: #475569;
        margin-top: 3px;
      }

      .print-titulo {
        text-align: center;
        font-size: 22px;
        font-weight: 800;
        letter-spacing: 0.22em;
        margin: 18px 0 2px;
      }

      .print-numero {
        text-align: center;
        font-size: 15px;
        font-weight: 700;
        color: #15803d;
        margin-bottom: 18px;
        letter-spacing: 0.04em;
      }

      .print-datos {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px 24px;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 12px 16px;
        margin-bottom: 16px;
      }

      .print-dato {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .print-campo {
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #64748b;
      }

      .print-valor {
        font-size: 12.5px;
        font-weight: 600;
      }

      .print-tabla {
        width: 100%;
        border-collapse: collapse;
        font-size: 12.5px;
        margin-bottom: 12px;
      }

      .print-tabla th {
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        padding: 7px 10px;
        text-align: left;
        text-transform: uppercase;
        font-size: 10.5px;
        letter-spacing: 0.06em;
        color: #334155;
      }

      .print-tabla td {
        border: 1px solid #cbd5e1;
        padding: 7px 10px;
      }

      .print-tabla tbody tr:nth-child(even) {
        background: #f8fafc;
      }

      .print-col-monto {
        text-align: right !important;
        width: 120px;
        font-variant-numeric: tabular-nums;
      }

      .print-total-row td {
        font-weight: 800;
        font-size: 13.5px;
        background: #f8fafc;
      }

      .print-total-row td.print-col-monto {
        color: #15803d;
      }

      .print-nota {
        font-size: 11px;
        font-style: italic;
        color: #334155;
        border: 1px dashed #94a3b8;
        border-radius: 6px;
        padding: 9px 12px;
        margin: 14px 0 30px;
      }

      .print-footer {
        display: flex;
        justify-content: space-between;
        gap: 40px;
        margin-top: 38px;
      }

      .print-firma {
        flex: 1;
        border-top: 1px solid #000;
        padding-top: 7px;
        text-align: center;
        font-size: 10.5px;
        color: #334155;
      }
    }
  `],
})
export class OrdenEstudianteDialogComponent implements OnInit {
  private ordenService = inject(OrdenPagoService);
  private snackBar = inject(MatSnackBar);
  dialogRef = inject(MatDialogRef<OrdenEstudianteDialogComponent>);
  data = inject<OrdenEstudianteData>(MAT_DIALOG_DATA);

  cantidadModulos = signal(this.data.modulosPendientes.length > 0 ? 1 : 0);
  creando = signal(false);
  ordenActiva = signal<OrdenPagoResponse | null>(null);
  docsBecaPendientes = signal<{ id_requisito: number; nombre: string; estado: string }[]>([]);

  modulosIncluidos = computed(() =>
    this.data.modulosPendientes.slice(0, this.cantidadModulos())
  );

  bloqueoBeca = computed(() => this.docsBecaPendientes().length > 0);

  listaDocBeca = computed(() =>
    this.docsBecaPendientes().map(d => d.nombre).join(', ')
  );

  saldoPendiente = computed(() => Math.max(0, this.data.totalEsperado - this.data.totalPagado));

  montoPreview = computed(() => {
    let total = 0;
    if (this.data.matriculaPendiente) total += this.data.precioMatricula;
    for (const mod of this.modulosIncluidos()) {
      total += mod.precio;
    }
    return total;
  });

  ngOnInit() {
    this.ordenService.getMisOrdenes(this.data.idDetalleProgramaAlumno).subscribe({
      next: (ordenes) => {
        const activa = ordenes.find(o => o.estado === 'emitida');
        if (activa) this.ordenActiva.set(activa);
      },
    });

    this.ordenService.puedeEmitir(this.data.idDetalleProgramaAlumno).subscribe({
      next: (res) => this.docsBecaPendientes.set(res.documentos_beca_pendientes),
      error: () => this.docsBecaPendientes.set([]),
    });
  }

  incModules() {
    if (this.cantidadModulos() < this.data.modulosPendientes.length) {
      this.cantidadModulos.update(v => v + 1);
    }
  }

  decModules() {
    if (this.cantidadModulos() > 0) {
      this.cantidadModulos.update(v => v - 1);
    }
  }

  emitir() {
    if (this.bloqueoBeca()) return;
    if (this.cantidadModulos() === 0 && !this.data.matriculaPendiente) return;
    this.creando.set(true);

    this.ordenService.emitir({
      id_detalle_programa_alumno: this.data.idDetalleProgramaAlumno,
      cubre_matricula: this.data.matriculaPendiente,
      cantidad_modulos: this.cantidadModulos(),
    }).subscribe({
      next: (orden) => {
        this.creando.set(false);
        this.ordenActiva.set(orden);
        this.snackBar.open(`Orden ${orden.numero} generada — imprimila para presentarla en caja`, 'Cerrar', { duration: 4000 });
      },
      error: (err) => {
        this.snackBar.open(err.error?.detail || 'Error al generar orden', 'Cerrar', { duration: 4000 });
        this.creando.set(false);
      },
    });
  }

  imprimir(): void {
    window.print();
  }

  readonly LOGO_UAGRM = LOGO_UAGRM;
  readonly LOGO_UPGC = LOGO_UPGC;

  alumnoNombre(ord: OrdenPagoResponse): string {
    if (ord.alumno) return [ord.alumno.apellido, ord.alumno.nombre].filter(Boolean).join(' ');
    return this.data.alumnoNombre;
  }

  registroOci(ord: OrdenPagoResponse): string {
    if (!ord.alumno) return '—';
    return ord.alumno.numero_registro || ord.alumno.ci || '—';
  }

  conceptoResumen(ord: OrdenPagoResponse): string {
    if (!ord.items || ord.items.length === 0) return '—';
    return ord.items.map(i => `${i.concepto}: Bs ${this.fmt(i.monto)}`).join(' · ');
  }

  fechaPorExtenso(iso: string): string {
    if (!iso) return '—';
    const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
      'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return `${d.getDate()} del mes ${meses[d.getMonth()]} del año ${d.getFullYear()}`;
  }

  cerrar(): void {
    this.dialogRef.close(this.ordenActiva() ?? null);
  }

  fechaDisplay(iso: string): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('es-BO', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
}