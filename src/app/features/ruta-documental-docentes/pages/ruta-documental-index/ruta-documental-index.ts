import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { TipoPrograma } from '../../../tipo-programa/models/tipo-programa.model';
import { TipoProgramaRequisitoService } from '../../services/tipo-programa-requisito.service';

@Component({
  selector: 'app-ruta-documental-index',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatIconModule, MatButtonModule, MatProgressSpinnerModule,
  ],
  templateUrl: './ruta-documental-index.html',
  styleUrl: './ruta-documental-index.css',
})
export class RutaDocumentalIndexComponent implements OnInit {
  private tipoProgramaService = inject(TipoProgramaService);
  private tipoProgramaRequisitoService = inject(TipoProgramaRequisitoService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  tipos = signal<TipoPrograma[]>([]);
  conteos = signal<Record<number, number>>({});
  loading = signal(true);

  ngOnInit(): void {
    this.tipoProgramaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        const activos = data.filter(t => t.estado === 'activo');
        this.tipos.set(activos);
        this.cargarConteos(activos);
      },
      error: () => this.loading.set(false),
    });
  }

  private cargarConteos(tipos: TipoPrograma[]): void {
    if (tipos.length === 0) {
      this.loading.set(false);
      return;
    }
    forkJoin(
      tipos.map(t =>
        this.tipoProgramaRequisitoService.getAll(t.id_tipo_programa).pipe(catchError(() => of([])))
      )
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resultados) => {
        const mapa: Record<number, number> = {};
        tipos.forEach((t, i) => { mapa[t.id_tipo_programa] = resultados[i].length; });
        this.conteos.set(mapa);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  conteoDe(tipo: TipoPrograma): number {
    return this.conteos()[tipo.id_tipo_programa] ?? 0;
  }

  totalTipos = computed(() => this.tipos().length);
  totalConfigurados = computed(() => {
    const conteos = this.conteos();
    return this.tipos().filter(t => (conteos[t.id_tipo_programa] ?? 0) > 0).length;
  });

  irADetalle(tipo: TipoPrograma): void {
    this.router.navigate(['/ruta-documental-docentes', tipo.id_tipo_programa]);
  }
}
