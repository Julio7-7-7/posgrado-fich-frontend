import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { EscalaCalificacionService } from '../../services/escala-calificacion.service';
import { EscalaCalificacion, ColorToken, COLOR_TOKENS, Tramo } from '../../models/escala-calificacion.model';
import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

interface TramoEdit {
  nombre: string;
  nota_tope: number | null;
  color_token: ColorToken;
}

const ESCALA_POR_DEFECTO: TramoEdit[] = [
  { nombre: 'Insuficiente', nota_tope: 65, color_token: 'danger' },
  { nombre: 'Suficiente', nota_tope: 70, color_token: 'warning' },
  { nombre: 'Bueno', nota_tope: 80, color_token: 'info' },
  { nombre: 'Distinguido', nota_tope: 90, color_token: 'primary' },
  { nombre: 'Sobresaliente', nota_tope: null, color_token: 'success' },
];

@Component({
  selector: 'app-escala-calificacion-detalle',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatInputModule, MatFormFieldModule, MatSelectModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatCardModule, MatTooltipModule,
    MatCheckboxModule, MatDialogModule,
  ],
  templateUrl: './escala-calificacion-detalle.html',
  styleUrl: './escala-calificacion-detalle.css',
})
export class EscalaCalificacionDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(EscalaCalificacionService);
  private tipoProgramaService = inject(TipoProgramaService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialog = inject(MatDialog);

  tipoProgramaId = 0;
  tipoProgramaNombre = signal('');

  historial = signal<EscalaCalificacion[]>([]);
  loading = signal(true);
  guardando = signal(false);
  formVisible = signal(false);
  aplicandoCard = signal<number | null>(null);

  tramos = signal<TramoEdit[]>(ESCALA_POR_DEFECTO.map(t => ({ ...t })));
  aplicarATodos = signal(false);
  colorTokens = COLOR_TOKENS;

  puedeGuardar = computed(() => {
    const t = this.tramos();
    return t.length >= 2 && t.every((_, i) => !this.errorDe(i));
  });

  ngOnInit(): void {
    this.tipoProgramaId = Number(this.route.snapshot.paramMap.get('id'));
    this.cargarDatos();
  }

  private cargarDatos(): void {
    this.loading.set(true);
    this.tipoProgramaService.getById(this.tipoProgramaId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (tp) => this.tipoProgramaNombre.set(tp.nombre),
    });

    this.service.getAll(this.tipoProgramaId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (escalas) => {
        this.historial.set(escalas);
        const activa = escalas.find(e => e.estado === 'activo');
        if (activa) {
          this.tramos.set(
            [...activa.tramos]
              .sort((a, b) => a.orden - b.orden)
              .map(t => ({ nombre: t.nombre, nota_tope: t.nota_tope, color_token: t.color_token })),
          );
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  irAtras(): void {
    this.router.navigate(['/escala-notas']);
  }

  abrirForm(): void {
    this.aplicarATodos.set(false);
    this.formVisible.set(true);
  }

  cancelarForm(): void {
    this.formVisible.set(false);
  }

  formatearFecha(iso: string): string {
    const d = new Date(iso);
    return `${d.toLocaleDateString('es-BO')} ${d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' })}`;
  }

  pisoDe(tramos: Tramo[], i: number): number {
    return i === 0 ? 0 : (tramos[i - 1].nota_tope ?? 0) + 1;
  }

  /** Ancho visual fijo del tramo reprobado (el primero), en % de la barra —
   * siempre ocupa lo mismo sin importar cuántos puntos reales abarque (0 a
   * su nota tope), para no robarle espacio a las etiquetas de los demás
   * tramos, que son los que de verdad cambian de configuración en configuración. */
  private readonly ANCHO_PRIMER_TRAMO = 20;

  /** Mapea una nota (0-100) a su posición horizontal (0-100%) en la barra:
   * comprime 0..techo0 en el ancho fijo del primer tramo, y estira
   * techo0..100 en el resto — así el eje deja de ser 1:1 con la nota real,
   * pero los tramos angostos ganan espacio legible. */
  private posX(tramos: Tramo[], nota: number): number {
    const techo0 = tramos[0].nota_tope ?? 100;
    if (techo0 <= 0) return 0;
    if (nota <= techo0) {
      return (nota / techo0) * this.ANCHO_PRIMER_TRAMO;
    }
    const restante = 100 - techo0;
    if (restante <= 0) return 100;
    return this.ANCHO_PRIMER_TRAMO + ((nota - techo0) / restante) * (100 - this.ANCHO_PRIMER_TRAMO);
  }

  segmentoLeft(tramos: Tramo[], i: number): number {
    return this.posX(tramos, this.pisoDe(tramos, i));
  }

  segmentoWidth(tramos: Tramo[], i: number): number {
    const techo = tramos[i].nota_tope ?? 100;
    return this.posX(tramos, techo) - this.segmentoLeft(tramos, i);
  }

  rangoDeTramo(tramos: Tramo[], i: number): string {
    const techo = tramos[i].nota_tope;
    return techo === null ? `${this.pisoDe(tramos, i)} – 100` : `${this.pisoDe(tramos, i)} – ${techo}`;
  }

  colorLabel(color: ColorToken): string {
    return this.colorTokens.find(c => c.value === color)?.label || color;
  }

  rangoDe(i: number): string {
    const t = this.tramos();
    const piso = i === 0 ? 0 : (t[i - 1].nota_tope ?? 0) + 1;
    const techo = t[i].nota_tope;
    return techo === null ? `${piso} – 100` : `${piso} – ${techo}`;
  }

  errorDe(i: number): string | null {
    const t = this.tramos();
    if (!t[i].nombre.trim()) return 'Obligatorio';
    const esUltimo = i === t.length - 1;
    if (esUltimo) {
      return t[i].nota_tope !== null ? 'El tramo más alto no lleva nota tope' : null;
    }
    const tope = t[i].nota_tope;
    if (tope === null) return 'Obligatorio';
    if (tope < 0 || tope > 99) return 'Entre 0 y 99';
    const anterior = i > 0 ? (t[i - 1].nota_tope ?? -1) : -1;
    if (tope <= anterior) return 'Debe ser mayor al tramo anterior';
    return null;
  }

  cambiarNombre(i: number, nombre: string): void {
    this.tramos.update(list => list.map((t, idx) => (idx === i ? { ...t, nombre } : t)));
  }

  cambiarNotaTope(i: number, valor: string): void {
    const n = valor === '' ? null : Number(valor);
    this.tramos.update(list => list.map((t, idx) => (idx === i ? { ...t, nota_tope: n } : t)));
  }

  cambiarColor(i: number, color: ColorToken): void {
    this.tramos.update(list => list.map((t, idx) => (idx === i ? { ...t, color_token: color } : t)));
  }

  agregarTramo(): void {
    this.tramos.update(list => {
      const copia = [...list];
      copia.splice(copia.length - 1, 0, { nombre: '', nota_tope: null, color_token: 'neutral' });
      return copia;
    });
  }

  eliminarTramo(i: number): void {
    if (i === 0) return;
    this.tramos.update(list => list.filter((_, idx) => idx !== i));
  }

  aplicarCardATodos(e: EscalaCalificacion): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        titulo: 'Aplicar a todos los tipos de programa',
        mensaje: `Esto reemplaza la escala activa de TODOS los tipos de programa por la de esta tarjeta ` +
          `(${e.tramos.map(t => t.nombre).join(', ')}) — aunque ya tengan una configurada, igual o distinta. ¿Continuar?`,
      },
    });
    dialogRef.afterClosed().subscribe(ok => {
      if (!ok) return;
      this.aplicandoCard.set(e.id_escala_calificacion);
      this.service.create({
        id_tipo_programa: this.tipoProgramaId,
        tramos: e.tramos.map(t => ({
          nombre: t.nombre,
          nota_tope: t.nota_tope,
          color_token: t.color_token,
          orden: t.orden,
        })),
        aplicar_a_todos: true,
      }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.aplicandoCard.set(null);
          this.cargarDatos();
          this.snackbar.open('Escala aplicada a todos los tipos de programa', 'OK', { duration: 3000 });
        },
        error: (err) => {
          this.aplicandoCard.set(null);
          this.snackbar.open(err.error?.detail || 'Error al aplicar la escala', 'Cerrar', { duration: 4500 });
        },
      });
    });
  }

  guardar(): void {
    if (!this.puedeGuardar()) return;

    if (this.aplicarATodos()) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        data: {
          titulo: 'Aplicar a todos los tipos de programa',
          mensaje: 'Esto reemplaza la escala activa de TODOS los tipos de programa, no solo de ' +
            `"${this.tipoProgramaNombre()}" — aunque ya tengan una configurada, igual o distinta. ¿Continuar?`,
        },
      });
      dialogRef.afterClosed().subscribe(ok => {
        if (ok) this.guardarEscala();
      });
      return;
    }

    this.guardarEscala();
  }

  private guardarEscala(): void {
    this.guardando.set(true);
    const tramos = this.tramos().map((t, i) => ({
      nombre: t.nombre.trim(),
      nota_tope: t.nota_tope,
      color_token: t.color_token,
      orden: i + 1,
    }));
    this.service.create({
      id_tipo_programa: this.tipoProgramaId,
      tramos,
      aplicar_a_todos: this.aplicarATodos(),
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.guardando.set(false);
        this.formVisible.set(false);
        this.cargarDatos();
        this.snackbar.open('Escala de calificación guardada y activada', 'OK', { duration: 3000 });
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err.error?.detail?.[0]?.msg || err.error?.detail || 'Error al guardar la escala', 'Cerrar', { duration: 4500 });
      },
    });
  }
}
