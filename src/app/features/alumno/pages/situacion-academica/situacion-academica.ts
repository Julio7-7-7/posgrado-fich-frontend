import { Component, OnInit, inject, input, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InscripcionEdicionService } from '../../../inscripciones/services/inscripcion-edicion.service';
import { InscripcionTranscript, TranscriptResponse } from '../../../inscripciones/models/inscripcion-edicion.model';
import { nombreCompleto, inicialesNombre, PersonaNombre } from '../../../../core/utils/nombre-utils';
import { mediaUrl } from '../../../../core/services/media.service';

@Component({
  selector: 'app-situacion-academica',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './situacion-academica.html',
  styleUrl: './situacion-academica.css',
})
export class SituacionAcademicaComponent implements OnInit {
  private service = inject(InscripcionEdicionService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  idAlumno = input.required<number>();
  modo = input<'admin' | 'propio'>('admin');

  transcript = signal<TranscriptResponse | null>(null);
  isLoading = signal(true);
  error = signal(false);

  nombreCompleto = nombreCompleto;
  inicialesNombre = inicialesNombre;

  alumno = computed<PersonaNombre | null>(() => {
    const t = this.transcript();
    if (!t) return null;
    return { nombre: t.alumno_nombre, apellido: t.alumno_apellido };
  });

  ngOnInit(): void {
    this.service.getTranscript(this.idAlumno())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (t) => {
          this.transcript.set(t);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.error.set(true);
        },
      });
  }

  inscripciones = computed<InscripcionTranscript[]>(() => {
    return [...(this.transcript()?.inscripciones ?? [])].sort((a, b) => {
      const pa = a.programa_nombre.localeCompare(b.programa_nombre, 'es');
      if (pa !== 0) return pa;
      return (b.edicion_numero ?? 0) - (a.edicion_numero ?? 0);
    });
  });

  promedioGeneral = computed<number | null>(() => this.transcript()?.promedio_general ?? null);

  conteoProgramas = computed<number>(() => {
    return new Set(this.inscripciones().map(i => i.programa_nombre)).size;
  });

  modulosAprobados(item: InscripcionTranscript): number {
    return item.modulos.filter(m => m.nota !== null && m.nota >= 66).length;
  }

  modulosConNota(item: InscripcionTranscript): number {
    return item.modulos.filter(m => m.nota !== null).length;
  }

  avancePct(item: InscripcionTranscript): number {
    if (!item.modulos.length) return 0;
    return Math.round((this.modulosAprobados(item) / item.modulos.length) * 100);
  }

  estadoClass(estado: string): string {
    return 'pill-' + estado;
  }

  getFotoUrl(foto: string | null | undefined): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img) img.style.display = 'none';
  }

  verDetalle(item: InscripcionTranscript): void {
    if (this.modo() === 'propio') {
      this.router.navigate(['/alumnos/inscripciones', item.id_detalle_programa_alumno]);
      return;
    }
    this.router.navigate(['/transcript', this.idAlumno()], {
      queryParams: { idDpa: item.id_detalle_programa_alumno },
    });
  }
}