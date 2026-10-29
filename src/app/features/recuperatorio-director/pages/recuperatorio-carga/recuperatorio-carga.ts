import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar } from '@angular/material/snack-bar';

import { UploadBoxComponent } from '../../../../shared/components/upload-box/upload-box';
import { RecuperatorioService } from '../../services/recuperatorio.service';
import { ModuloVencidoIncompleto } from '../../models/recuperatorio.model';

interface FilaAlumno {
  id_detalle_programa_alumno: number;
  nombreCompleto: string;
  pagado: boolean;
  incluir: boolean;
  nota: number | null;
}

@Component({
  selector: 'app-recuperatorio-carga',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterLink,
    MatIconModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule,
    MatProgressSpinnerModule, MatTooltipModule, UploadBoxComponent,
  ],
  templateUrl: './recuperatorio-carga.html',
  styleUrl: './recuperatorio-carga.css',
})
export class RecuperatorioCargaComponent implements OnInit {
  private service = inject(RecuperatorioService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  isLoading = signal(true);
  isGuardando = signal(false);
  modulo = signal<ModuloVencidoIncompleto | null>(null);
  filas = signal<FilaAlumno[]>([]);

  motivo = signal('');
  archivo = signal<File | null>(null);
  archivoNombre = signal('');
  archivoTamano = signal('');
  comprobanteBase64 = signal<string | null>(null);

  seleccionados = computed(() => this.filas().filter(f => f.incluir));
  puedeGuardar = computed(() => {
    const sel = this.seleccionados();
    if (sel.length === 0) return false;
    if (sel.some(f => f.nota === null || f.nota < 0 || f.nota > 100)) return false;
    if (!this.motivo().trim()) return false;
    if (!this.comprobanteBase64()) return false;
    return true;
  });

  ngOnInit(): void {
    const idDpm = Number(this.route.snapshot.paramMap.get('idDpm'));
    this.service.getVencidosIncompletos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        const mod = data.find(m => m.id_detalle_programa_modulo === idDpm) ?? null;
        this.modulo.set(mod);
        this.filas.set(
          (mod?.alumnos_pendientes ?? []).map(a => ({
            id_detalle_programa_alumno: a.id_detalle_programa_alumno,
            nombreCompleto: a.alumno ? `${a.alumno.apellido} ${a.alumno.nombre}` : `Alumno #${a.id_detalle_programa_alumno}`,
            pagado: a.pagado,
            incluir: true,
            nota: null,
          })),
        );
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  actualizarNota(fila: FilaAlumno, valor: string | number | null): void {
    const n = valor === '' || valor === null ? null : Number(valor);
    this.filas.update(fs => fs.map(f => f.id_detalle_programa_alumno === fila.id_detalle_programa_alumno ? { ...f, nota: n } : f));
  }

  actualizarIncluir(fila: FilaAlumno, incluir: boolean): void {
    this.filas.update(fs => fs.map(f => f.id_detalle_programa_alumno === fila.id_detalle_programa_alumno ? { ...f, incluir } : f));
  }

  onFileSelected(file: File): void {
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      this.snackBar.open('Solo se aceptan imágenes (JPG, PNG, GIF, WebP) o PDF', 'Cerrar', { duration: 4000 });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.snackBar.open('El archivo no puede superar 10 MB', 'Cerrar', { duration: 4000 });
      return;
    }
    this.archivo.set(file);
    this.archivoNombre.set(file.name);
    this.archivoTamano.set(`${(file.size / 1024).toFixed(0)} KB`);

    const reader = new FileReader();
    reader.onload = () => this.comprobanteBase64.set(reader.result as string);
    reader.onerror = () => this.snackBar.open('Error al leer el archivo', 'Cerrar', { duration: 4000 });
    reader.readAsDataURL(file);
  }

  quitarArchivo(): void {
    this.archivo.set(null);
    this.archivoNombre.set('');
    this.archivoTamano.set('');
    this.comprobanteBase64.set(null);
  }

  guardar(): void {
    const mod = this.modulo();
    const comprobante = this.comprobanteBase64();
    if (!mod || !comprobante || !this.puedeGuardar()) return;

    const hoy = new Date().toISOString().slice(0, 10);
    this.isGuardando.set(true);
    this.service.cargar({
      id_detalle_programa_modulo: mod.id_detalle_programa_modulo,
      motivo: this.motivo().trim(),
      comprobante,
      notas: this.seleccionados().map(f => ({
        id_detalle_programa_alumno: f.id_detalle_programa_alumno,
        nota: f.nota as number,
        fecha: hoy,
      })),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resultado) => {
        this.isGuardando.set(false);
        this.snackBar.open(`${resultado.length} nota(s) de recuperatorio registrada(s)`, 'Cerrar', { duration: 4000 });
        this.router.navigate(['/recuperatorios']);
      },
      error: (err) => {
        this.isGuardando.set(false);
        this.snackBar.open(err?.error?.detail ?? 'Error al registrar las notas', 'Cerrar', { duration: 5000 });
      },
    });
  }
}
