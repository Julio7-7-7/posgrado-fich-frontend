import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { InformeNotasService } from '../../services/informe-notas.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import {
  InformeNotas, InformeContenido, CertificadoNotasInfo,
} from '../../models/informe-notas.model';
import { PrintInformeNotasComponent } from '../../../../features/imprimibles/informe-notas/print-informe-notas';

interface AlumnoOption {
  id_detalle_programa_alumno: number;
  nombre: string;
}

@Component({
  selector: 'app-informe-preview',
  standalone: true,
  imports: [
    CommonModule, MatButtonModule, MatIconModule, MatSnackBarModule, MatProgressSpinnerModule,
    MatFormFieldModule, MatSelectModule, MatCheckboxModule, PrintInformeNotasComponent,
  ],
  templateUrl: './informe-preview.html',
  styleUrl: './informe-preview.css',
})
export class InformePreviewComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(InformeNotasService);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private navBack = inject(NavigationBackService);

  data = signal<InformeNotas | null>(null);
  cargando = signal(false);
  certificados = signal<CertificadoNotasInfo[]>([]);

  esBorrador = computed(() => {
    const d = this.data();
    if (!d) return false;
    return (d.contenido?.tipo || d.tipo) === 'borrador';
  });

  contenido = computed<InformeContenido | null>(() => {
    const d = this.data();
    return d?.contenido ?? null;
  });

  soloPagados = signal(false);
  alumnoFiltro = signal<number | null>(null);

  alumnosDisponibles = computed<AlumnoOption[]>(() => {
    const c = this.contenido();
    if (!c) return [];
    const opciones = (c.carreras ?? []).flatMap(car => car.matriz_filas.map(f => ({
      id_detalle_programa_alumno: f.id_detalle_programa_alumno,
      nombre: `${f.apellido} ${f.nombre}`.trim(),
    })));
    return opciones.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  });

  ngOnInit(): void {
    const nav = this.router.getCurrentNavigation();
    const stateData = nav?.extras?.state?.['informe'] ?? history.state?.['informe'];
    if (stateData) {
      this.data.set(stateData);
      this.cargarCertificadosSiCorresponde();
      return;
    }

    const idParam = Number(this.route.snapshot.queryParamMap.get('id'));
    if (idParam) {
      this.cargando.set(true);
      this.service.getInforme(idParam).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: informe => {
          this.data.set(informe);
          this.cargando.set(false);
          this.cargarCertificadosSiCorresponde();
        },
        error: () => {
          this.cargando.set(false);
          this.snackBar.open('Informe no encontrado', 'Cerrar', { duration: 3000 });
          this.router.navigate(['/informes-notas']);
        },
      });
      return;
    }

    this.router.navigate(['/informes-notas']);
  }

  private cargarCertificadosSiCorresponde(): void {
    const d = this.data();
    if (!d) return;
    const esFinal = (d.contenido?.tipo || d.tipo) === 'final';
    if (!esFinal) return;

    this.service.getCertificadosPorInforme(d.id_informe).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => this.certificados.set(res.certificados),
      error: () => this.certificados.set([]),
    });
  }

  volver(): void {
    this.navBack.retornar(['/informes-notas'], {
      queryParams: { edicion: this.contenido()?.id_programa_version_edicion ?? undefined },
    });
  }

  imprimir(): void {
    window.print();
  }
}