import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';

import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { TipoProgramaRequisitoService } from '../../services/tipo-programa-requisito.service';
import { RequisitoService } from '../../../requisitos/services/requisito.service';
import { RequisitoResponse } from '../../../requisitos/models/requisito.model';
import { RequisitosFormComponent } from '../../../requisitos/pages/requisitos-form/requisitos-form';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-ruta-documental-detalle',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterLink,
    MatIconModule, MatButtonModule, MatInputModule, MatFormFieldModule,
    MatProgressSpinnerModule, MatSnackBarModule, MatDividerModule, MatDialogModule, MatTooltipModule,
    DragDropModule,
  ],
  templateUrl: './ruta-documental-detalle.html',
  styleUrl: './ruta-documental-detalle.css',
})
export class RutaDocumentalDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tipoProgramaService = inject(TipoProgramaService);
  private tipoProgramaRequisitoService = inject(TipoProgramaRequisitoService);
  private requisitoService = inject(RequisitoService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialog = inject(MatDialog);
  private auth = inject(AuthService);

  canCrearRequisitos = computed(() => this.auth.hasPermiso('requisitos.crear'));

  tipoProgramaId = 0;
  tipoProgramaNombre = signal('');

  asociados = signal<RequisitoResponse[]>([]);
  todosRequisitos = signal<RequisitoResponse[]>([]);
  loading = signal(true);
  guardando = signal(false);

  busqueda = signal('');

  asociadosIds = computed(() => new Set(this.asociados().map(r => r.id_requisito)));

  disponiblesFiltrados = computed(() => {
    const term = this.busqueda().toLowerCase().trim();
    const ids = this.asociadosIds();
    const disponibles = this.todosRequisitos().filter(r => !ids.has(r.id_requisito));
    if (!term) return disponibles;
    return disponibles.filter(r => r.nombre.toLowerCase().includes(term));
  });

  ngOnInit(): void {
    this.tipoProgramaId = Number(this.route.snapshot.paramMap.get('id'));
    this.cargarDatos();
  }

  private cargarDatos(): void {
    this.loading.set(true);
    forkJoin({
      tipo: this.tipoProgramaService.getById(this.tipoProgramaId),
      asociados: this.tipoProgramaRequisitoService.getAll(this.tipoProgramaId),
      todos: this.requisitoService.getAll(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ tipo, asociados, todos }) => {
        this.tipoProgramaNombre.set(tipo.nombre);
        this.asociados.set(asociados);
        this.todosRequisitos.set(todos.filter(r => r.estado === 'activo'));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  irAtras(): void {
    this.router.navigate(['/ruta-documental-docentes']);
  }

  agregarRequisito(requisito: RequisitoResponse): void {
    const nuevos = [...this.asociados(), requisito];
    this.guardar(nuevos);
  }

  abrirCrearRequisito(): void {
    const nombrePrefill = this.busqueda().trim();
    const ref = this.dialog.open(RequisitosFormComponent, {
      width: '520px',
      data: nombrePrefill ? { nombre: nombrePrefill } : null,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((nuevo: RequisitoResponse | undefined) => {
      if (!nuevo) return;
      this.todosRequisitos.update(list => [...list, nuevo]);
      this.busqueda.set('');
      this.agregarRequisito(nuevo);
    });
  }

  quitarRequisito(requisito: RequisitoResponse): void {
    const nuevos = this.asociados().filter(r => r.id_requisito !== requisito.id_requisito);
    this.guardar(nuevos);
  }

  onDropAsociado(event: CdkDragDrop<RequisitoResponse[]>): void {
    if (event.previousIndex === event.currentIndex) return;
    const nuevos = [...this.asociados()];
    moveItemInArray(nuevos, event.previousIndex, event.currentIndex);
    this.guardar(nuevos);
  }

  private guardar(nuevaLista: RequisitoResponse[]): void {
    const anterior = this.asociados();
    this.asociados.set(nuevaLista);
    this.guardando.set(true);
    this.tipoProgramaRequisitoService.sincronizar(
      this.tipoProgramaId,
      nuevaLista.map(r => r.id_requisito),
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado) => {
        this.asociados.set(actualizado);
        this.guardando.set(false);
      },
      error: (err) => {
        this.asociados.set(anterior);
        this.guardando.set(false);
        this.snackbar.open(err.error?.detail || 'Error al guardar', 'Cerrar', { duration: 4000 });
      },
    });
  }
}
