import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DetalleService } from '../../services/detalle.service';
import { DetalleProgramaModulo } from '../../models/detalle.model';
import { AlumnoListaModulo, ListaModuloGenerarResponse, ListaModuloHistorialResponse } from '../../models/lista-modulo.model';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { nombreCompleto, inicialesNombre } from '../../../../core/utils/nombre-utils';

@Component({
  selector: 'app-lista-modulo-page',
  standalone: true,
  imports: [
    CommonModule, MatButtonModule, MatIconModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule,
  ],
  templateUrl: './lista-modulo-page.html',
  styleUrl: './lista-modulo-page.css',
})
export class ListaModuloPageComponent implements OnInit {
  nombreCompleto = nombreCompleto;
  inicialesNombre = inicialesNombre;

  private service = inject(DetalleService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private navBack = inject(NavigationBackService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  detalleId = signal(0);
  modulo = signal<DetalleProgramaModulo | null>(null);
  isLoading = signal(true);
  error = signal<string | null>(null);

  candidatos = signal<AlumnoListaModulo[]>([]);
  cargandoCandidatos = signal(true);
  seleccionados = signal<Set<number>>(new Set());
  generando = signal(false);

  incluyeNoPagados = computed(() => {
    const sel = this.seleccionados();
    return this.candidatos().some(c => sel.has(c.id_detalle_programa_alumno) && !c.pago_ok);
  });

  historial = signal<ListaModuloHistorialResponse[]>([]);
  cargandoHistorial = signal(true);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('detalleId');
    if (!id) {
      this.router.navigate(['/programas']);
      return;
    }
    this.detalleId.set(+id);
    this.cargarModulo();
    this.cargarCandidatos();
    this.cargarHistorial();
  }

  private cargarModulo(): void {
    this.isLoading.set(true);
    this.service.getById(this.detalleId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: m => { this.modulo.set(m); this.isLoading.set(false); },
      error: () => { this.error.set('No se pudo cargar el módulo'); this.isLoading.set(false); },
    });
  }

  cargarCandidatos(): void {
    this.cargandoCandidatos.set(true);
    this.service.candidatosListaProgramacion(this.detalleId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: c => {
        this.candidatos.set(c);
        this.seleccionados.set(new Set(c.filter(x => x.pago_ok).map(x => x.id_detalle_programa_alumno)));
        this.cargandoCandidatos.set(false);
      },
      error: () => {
        this.cargandoCandidatos.set(false);
        this.snackbar.open('Error al cargar los alumnos', 'Cerrar', { duration: 4000 });
      },
    });
  }

  cargarHistorial(): void {
    this.cargandoHistorial.set(true);
    this.service.historialListaProgramacion(this.detalleId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: h => { this.historial.set(h); this.cargandoHistorial.set(false); },
      error: () => {
        this.cargandoHistorial.set(false);
        this.snackbar.open('Error al cargar el historial', 'Cerrar', { duration: 4000 });
      },
    });
  }

  toggleAlumno(id: number): void {
    const set = new Set(this.seleccionados());
    if (set.has(id)) set.delete(id); else set.add(id);
    this.seleccionados.set(set);
  }

  estaSeleccionado(id: number): boolean {
    return this.seleccionados().has(id);
  }

  esManual(c: AlumnoListaModulo): boolean {
    return this.estaSeleccionado(c.id_detalle_programa_alumno) !== c.pago_ok;
  }

  seleccionarTodos(): void {
    this.seleccionados.set(new Set(this.candidatos().map(c => c.id_detalle_programa_alumno)));
  }

  soloConPago(): void {
    this.seleccionados.set(new Set(this.candidatos().filter(c => c.pago_ok).map(c => c.id_detalle_programa_alumno)));
  }

  deseleccionarTodos(): void {
    this.seleccionados.set(new Set());
  }

  generar(): void {
    if (this.generando() || this.seleccionados().size === 0) return;
    this.generando.set(true);
    const ids = Array.from(this.seleccionados());
    this.service.generarListaProgramacion(this.detalleId(), ids).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (resp: ListaModuloGenerarResponse) => {
        this.generando.set(false);
        this.router.navigate(['preview'], { relativeTo: this.route, state: { lista: resp } });
      },
      error: err => {
        this.generando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al generar la lista', 'Cerrar', { duration: 5000 });
      },
    });
  }

  verLista(h: ListaModuloHistorialResponse): void {
    this.router.navigate(['preview'], { relativeTo: this.route, queryParams: { idLista: h.id_lista_modulo } });
  }

  volver(): void {
    const url = this.router.url.replace(/\/modulos\/.*/, '/modulos');
    this.navBack.retornar(url || '/programas');
  }

  fechaDisplay(iso: string): string {
    return new Date(iso).toLocaleString('es-BO', { dateStyle: 'medium', timeStyle: 'short' });
  }
}
