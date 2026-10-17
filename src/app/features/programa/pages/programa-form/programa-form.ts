import { Component, OnInit, signal, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { ProgramaService } from '../../services/programa.service';
import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { ProgramaCreate, Programa } from '../../models/programa.model';
import { TipoPrograma } from '../../../tipo-programa/models/tipo-programa.model';
import { mediaUrl } from '../../../../core/services/media.service';

@Component({
  selector: 'app-programa-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './programa-form.html',
  styleUrl: './programa-form.css',
})
export class ProgramaFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(ProgramaService);
  private tipoProgramaService = inject(TipoProgramaService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialogRef = inject(MatDialogRef<ProgramaFormComponent>);

  data: Programa | null = inject(MAT_DIALOG_DATA);

  form: FormGroup;
  idEditando: number | null = null;
  loading = signal(false);
  cargandoDatos = signal(false);
  tiposPrograma = signal<TipoPrograma[]>([]);
  fotoPreview = signal<string | null>(null);
  fotoBase64 = signal<string | null>(null);
  fotoActual = signal<string | null>(null);
  archivoSeleccionado = signal<boolean>(false);
  dragOver = signal(false);

  constructor() {
    this.form = this.fb.group({
      codigo: ['', [Validators.required, Validators.maxLength(20)]],
      nombre_programa: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
      id_tipo_programa: [null, Validators.required],
      estado: ['activo', Validators.required],
    });
  }

  ngOnInit(): void {
    this.cargarTiposPrograma();
    if (this.data) {
      this.idEditando = this.data.id_programa;
      this.cargarDatosParaEditar(this.data);
    }
  }

  private cargarTiposPrograma() {
    this.tipoProgramaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.tiposPrograma.set(data.filter(t => t.estado === 'activo'));
      },
      error: () => {
        this.snackbar.open('No se pudieron cargar los tipos de programa', 'Cerrar', { duration: 3000 });
      },
    });
  }

  private cargarDatosParaEditar(programa: Programa) {
    this.cargandoDatos.set(true);
    const { codigo, nombre_programa, id_tipo_programa, estado, foto } = programa;
    this.form.patchValue({ codigo, nombre_programa, id_tipo_programa, estado });

    if (foto) {
      this.fotoPreview.set(mediaUrl(foto));
      this.fotoActual.set(foto);
    }

    const activos = this.tiposPrograma();
    const existe = activos.some(t => t.id_tipo_programa === id_tipo_programa);
    if (!existe && programa.tipo_programa) {
      this.tiposPrograma.set([programa.tipo_programa, ...activos]);
    }

    this.cargandoDatos.set(false);
  }

  onFotoSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.procesarArchivo(file);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.procesarArchivo(file);
  }

  private procesarArchivo(file: File): void {
    const formatosPermitidos = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!formatosPermitidos.includes(file.type)) {
      this.snackbar.open('Formato no soportado. Use jpg, png, gif o webp', 'Cerrar', { duration: 4000 });
      return;
    }

    this.archivoSeleccionado.set(true);
    const reader = new FileReader();
    reader.onload = () => {
      this.fotoPreview.set(reader.result as string);
      this.fotoBase64.set(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  eliminarFoto(): void {
    this.fotoPreview.set(null);
    this.fotoBase64.set(null);
    this.fotoActual.set(null);
    this.archivoSeleccionado.set(false);
  }

  guardar() {
    if (this.form.invalid) return;

    this.loading.set(true);
    const datos: ProgramaCreate = {
      ...this.form.value,
    };

    if (this.fotoBase64()) {
      datos.foto = this.fotoBase64();
    } else if (this.idEditando && this.fotoActual() === null && this.fotoPreview() === null) {
      datos.foto = null;
    } else if (!this.idEditando) {
      datos.foto = null;
    }

    const peticion = this.idEditando
      ? this.service.update(this.idEditando, datos)
      : this.service.create(datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.loading.set(false);
        const mensaje = this.idEditando ? 'Programa actualizado con éxito' : 'Programa creado con éxito';
        this.snackbar.open(mensaje, 'OK', { duration: 3000 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading.set(false);
        this.snackbar.open(
          err.error?.detail || 'Ocurrió un error al procesar la solicitud',
          'Cerrar',
          { duration: 4000 }
        );
      },
    });
  }
}
