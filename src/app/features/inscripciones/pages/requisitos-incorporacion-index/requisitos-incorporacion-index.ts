import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { SolicitudRequisitoService } from '../../services/solicitud-requisito.service';
import { SolicitudRequisito, Requisito } from '../../models/solicitud-requisito.model';
import { TIPOS_SOLICITUD, TipoSolicitud } from '../../models/tipo-solicitud.const';

@Component({
  selector: 'app-requisitos-incorporacion-index',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule, MatButtonModule, MatTooltipModule, MatProgressSpinnerModule, MatTableModule,
  ],
  templateUrl: './requisitos-incorporacion-index.html',
  styleUrl: './requisitos-incorporacion-index.css',
})
export class RequisitosIncorporacionIndexComponent implements OnInit {
  private service = inject(SolicitudRequisitoService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  readonly tipos = TIPOS_SOLICITUD;
  readonly columnas = ['numero', 'tipo', 'configurados'];

  configs = signal<Record<number, SolicitudRequisito[]>>({});
  allRequisitos = signal<Requisito[]>([]);
  isLoading = signal(true);

  totalConfigurados = computed(() =>
    this.tipos.reduce((acc, t) => acc + this.items(t.id).length, 0)
  );

  ngOnInit(): void {
    this.cargarDatos();
  }

  items(tipoId: number): SolicitudRequisito[] {
    return this.configs()[tipoId] ?? [];
  }

  cargarDatos(): void {
    this.isLoading.set(true);
    let pending = this.tipos.length + 1;
    const onComplete = () => {
      if (--pending <= 0) this.isLoading.set(false);
    };

    for (const t of this.tipos) {
      this.service.getRequisitosConfigurados(t.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: data => {
          this.configs.update(c => ({ ...c, [t.id]: data }));
          onComplete();
        },
        error: () => onComplete(),
      });
    }

    this.service.getTodosLosRequisitos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => { this.allRequisitos.set(data); onComplete(); },
      error: () => onComplete(),
    });
  }

  irADetalle(tipo: TipoSolicitud): void {
    this.router.navigate(['/requisitos-incorporacion', tipo.id]);
  }
}
