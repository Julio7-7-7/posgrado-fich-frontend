import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { SolicitudRequisitoService } from '../../services/solicitud-requisito.service';
import { SolicitudRequisito, Requisito } from '../../models/solicitud-requisito.model';
import { TIPOS_SOLICITUD, TipoSolicitud } from '../../models/tipo-solicitud.const';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-requisitos-incorporacion-detalle',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule, MatButtonModule, MatTooltipModule, MatProgressSpinnerModule,
    MatSelectModule, MatFormFieldModule, MatSnackBarModule, MatDialogModule,
  ],
  templateUrl: './requisitos-incorporacion-detalle.html',
  styleUrl: './requisitos-incorporacion-detalle.css',
})
export class RequisitosIncorporacionDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(SolicitudRequisitoService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);

  tipoId = 0;
  tipo = signal<TipoSolicitud | null>(null);

  items = signal<SolicitudRequisito[]>([]);
  allRequisitos = signal<Requisito[]>([]);
  isLoading = signal(true);
  seleccionAgregar = signal<number | null>(null);

  requisitoById = computed(() => new Map(this.allRequisitos().map(r => [r.id_requisito, r] as const)));

  requisitosDisponibles = computed(() => {
    const configurados = new Set(this.items().map(i => i.id_requisito));
    return this.allRequisitos().filter(r => !configurados.has(r.id_requisito));
  });

  ngOnInit(): void {
    this.tipoId = Number(this.route.snapshot.paramMap.get('id'));
    this.tipo.set(TIPOS_SOLICITUD.find(t => t.id === this.tipoId) ?? null);
    this.cargarDatos();
  }

  descripcionDe(idRequisito: number): string | null {
    return this.requisitoById().get(idRequisito)?.descripcion ?? null;
  }

  irAtras(): void {
    this.router.navigate(['/requisitos-incorporacion']);
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    let pending = 2;
    const onComplete = () => {
      if (--pending <= 0) this.isLoading.set(false);
    };

    this.service.getRequisitosConfigurados(this.tipoId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => { this.items.set(data); onComplete(); },
      error: () => onComplete(),
    });

    this.service.getTodosLosRequisitos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => { this.allRequisitos.set(data); onComplete(); },
      error: () => onComplete(),
    });
  }

  agregar(): void {
    const idRequisito = this.seleccionAgregar();
    if (idRequisito == null) return;

    this.service.agregarRequisito(idRequisito, this.tipoId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (nuevo) => {
        this.items.update(list => [...list, nuevo]);
        this.seleccionAgregar.set(null);
        this.snackBar.open(`Requisito agregado a ${this.tipo()?.label.toLowerCase()}`, 'Cerrar', { duration: 2500 });
      },
      error: (err) => {
        this.snackBar.open(err.error?.detail || 'Error al agregar requisito', 'Cerrar', { duration: 3000 });
      },
    });
  }

  quitar(item: SolicitudRequisito): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        titulo: 'Quitar requisito',
        mensaje: `¿Quitar "${item.requisito_nombre}" de los documentos requeridos para ${this.tipo()?.label.toLowerCase()}?`,
      },
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.service.toggleEstado(item.id_solicitud_requisito, false).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: () => {
            this.items.update(list => list.filter(i => i.id_solicitud_requisito !== item.id_solicitud_requisito));
            this.snackBar.open('Requisito quitado', 'Cerrar', { duration: 2000 });
          },
          error: () => {
            this.snackBar.open('Error al quitar requisito', 'Cerrar', { duration: 3000 });
          },
        });
      }
    });
  }
}
