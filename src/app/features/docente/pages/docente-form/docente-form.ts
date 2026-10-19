import { Component, OnInit, signal, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { DocenteService } from '../../services/docente.service';
import { Docente, DocenteBuscarResponse, DocenteCreate } from '../../models/docente.model';

const CAMPOS_PERSONA = ['ci', 'expedido', 'nombre', 'apellido', 'genero', 'celular', 'correo'] as const;

@Component({
  selector: 'app-docente-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './docente-form.html',
  styleUrl: './docente-form.css'
})
export class DocenteFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(DocenteService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialogRef = inject(MatDialogRef<DocenteFormComponent>);

  data: Docente | null = inject(MAT_DIALOG_DATA);

  form: FormGroup;
  loading = signal(false);

  private busqueda$ = new Subject<string>();
  private busquedaSeq = 0;
  terminoBusqueda = signal('');
  buscando = signal(false);
  resultadosBusqueda = signal<DocenteBuscarResponse[]>([]);
  personaVinculada = signal<DocenteBuscarResponse | null>(null);
  private confirmarVinculo = signal(false);

  constructor() {
    this.form = this.fb.group({
      ci: [this.data?.ci ?? '', [Validators.required, Validators.minLength(5)]],
      nombre: [this.data?.nombre ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      apellido: [this.data?.apellido ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      genero: [this.data?.genero ?? null, Validators.required],
      expedido: [this.data?.expedido ?? null],
      grado: [this.data?.grado ?? null],
      titulo: [this.data?.titulo ?? null, [Validators.maxLength(100)]],
      celular: [this.data?.celular ?? null, [Validators.maxLength(20), Validators.pattern('^[0-9]+$')]],
      correo: [this.data?.correo ?? '', [Validators.required, Validators.email]],
      estado: [this.data?.estado ?? 'activo', Validators.required],
    });
  }

  soloNumeros(event: KeyboardEvent) {
    const char = event.key;
    if (char.length === 1 && !/^[0-9]$/.test(char)) {
      event.preventDefault();
    }
  }

  soloLetras(event: KeyboardEvent) {
    const char = event.key;
    if (char.length === 1 && !/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]$/.test(char)) {
      event.preventDefault();
    }
  }

  ngOnInit(): void {
    if (this.data) return;

    this.busqueda$.pipe(
      takeUntilDestroyed(this.destroyRef),
      debounceTime(300),
      distinctUntilChanged(),
    ).subscribe(q => {
      if (q.trim().length < 3) {
        this.resultadosBusqueda.set([]);
        return;
      }
      this.buscarPersona(q.trim());
    });
  }

  onBuscar(valor: string): void {
    this.terminoBusqueda.set(valor);
    this.busqueda$.next(valor);
  }

  private buscarPersona(q: string): void {
    const seq = ++this.busquedaSeq;
    this.buscando.set(true);
    this.service.buscar(q).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: resultados => {
        if (seq !== this.busquedaSeq) return;
        this.resultadosBusqueda.set(resultados);
        this.buscando.set(false);
      },
      error: () => {
        if (seq !== this.busquedaSeq) return;
        this.buscando.set(false);
      },
    });
  }

  seleccionarPersona(persona: DocenteBuscarResponse): void {
    this.form.patchValue({
      ci: persona.ci,
      expedido: persona.expedido,
      nombre: persona.nombre,
      apellido: persona.apellido,
      genero: persona.genero,
      celular: persona.celular,
      correo: persona.email,
    });
    for (const campo of CAMPOS_PERSONA) this.form.get(campo)?.disable();
    this.personaVinculada.set(persona);
    this.confirmarVinculo.set(true);
    this.resultadosBusqueda.set([]);
    this.terminoBusqueda.set('');
  }

  quitarVinculo(): void {
    for (const campo of CAMPOS_PERSONA) this.form.get(campo)?.enable();
    this.form.patchValue({ ci: '', expedido: null, nombre: '', apellido: '', genero: null, celular: null, correo: '' });
    this.personaVinculada.set(null);
    this.confirmarVinculo.set(false);
  }

  guardar() {
    if (this.form.invalid) return;

    this.loading.set(true);
    const datos = {
      ...this.form.getRawValue(),
      confirmar_vinculo: this.confirmarVinculo(),
    } as DocenteCreate;

    const peticion = this.data
      ? this.service.update(this.data.id_docente, datos)
      : this.service.create(datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (docente) => {
        this.loading.set(false);
        const mensaje = this.data ? 'Docente actualizado con éxito' : 'Docente creado con éxito';
        this.snackbar.open(mensaje, 'OK', { duration: 3000 });
        this.dialogRef.close(docente);
      },
      error: (err) => {
        this.loading.set(false);
        const conflicto = err.status === 409 ? err.error?.detail?.persona_existente : null;
        if (conflicto) {
          this.seleccionarPersona({
            id_usuario: null,
            email: conflicto.correo,
            ci: conflicto.ci,
            expedido: conflicto.expedido,
            nombre: conflicto.nombre,
            apellido: conflicto.apellido,
            genero: conflicto.genero,
            celular: conflicto.celular,
            roles: conflicto.roles || [],
            es_docente: conflicto.es_docente,
            id_docente: null,
          });
          this.snackbar.open(
            'Esta persona ya existe en el sistema — revisá los datos y confirmá para agregarle el rol de docente',
            'Cerrar',
            { duration: 6000 },
          );
          return;
        }
        this.snackbar.open(
          err.error?.detail || 'Ocurrió un error al procesar la solicitud',
          'Cerrar',
          { duration: 4000 }
        );
      }
    });
  }
}
