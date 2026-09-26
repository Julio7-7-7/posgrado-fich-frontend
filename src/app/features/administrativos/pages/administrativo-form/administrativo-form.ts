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

import { AdministrativoService } from '../../services/administrativo.service';
import { Administrativo, AdministrativoBuscarResponse, AdministrativoCreate } from '../../models/administrativo.model';

const CAMPOS_PERSONA = ['ci', 'expedido', 'nombre', 'apellido', 'celular', 'correo'] as const;

@Component({
  selector: 'app-administrativo-form',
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
  templateUrl: './administrativo-form.html',
  styleUrl: './administrativo-form.css'
})
export class AdministrativoFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(AdministrativoService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialogRef = inject(MatDialogRef<AdministrativoFormComponent>);

  data: Administrativo | null = inject(MAT_DIALOG_DATA);

  form: FormGroup;
  loading = signal(false);

  private busqueda$ = new Subject<string>();
  private busquedaSeq = 0;
  terminoBusqueda = signal('');
  buscando = signal(false);
  resultadosBusqueda = signal<AdministrativoBuscarResponse[]>([]);
  personaVinculada = signal<AdministrativoBuscarResponse | null>(null);
  private confirmarVinculo = signal(false);

  readonly expedidos = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TRJ', 'BN', 'PD'];

  constructor() {
    this.form = this.fb.group({
      ci: [this.data?.ci ?? '', [Validators.required, Validators.minLength(5)]],
      expedido: [this.data?.expedido ?? null],
      nombre: [this.data?.nombre ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      apellido: [this.data?.apellido ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      celular: [this.data?.celular ?? null, [Validators.maxLength(20), Validators.pattern('^[0-9]+$')]],
      correo: [this.data?.correo ?? '', [Validators.required, Validators.email]],
      cargo: [this.data?.cargo ?? null],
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

  seleccionarPersona(persona: AdministrativoBuscarResponse): void {
    this.form.patchValue({
      ci: persona.ci,
      expedido: persona.expedido,
      nombre: persona.nombre,
      apellido: persona.apellido,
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
    this.form.patchValue({ ci: '', expedido: null, nombre: '', apellido: '', celular: null, correo: '' });
    this.personaVinculada.set(null);
    this.confirmarVinculo.set(false);
  }

  guardar() {
    if (this.form.invalid) return;

    this.loading.set(true);
    const datos = {
      ...this.form.getRawValue(),
      confirmar_vinculo: this.confirmarVinculo(),
    } as AdministrativoCreate;

    const peticion = this.data
      ? this.service.update(this.data.id_administrativo, datos)
      : this.service.create(datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado) => {
        this.loading.set(false);
        const mensaje = this.data
          ? 'Administrativo actualizado con éxito'
          : 'Administrativo creado con éxito';
        this.snackbar.open(mensaje, 'OK', { duration: 3000 });
        this.dialogRef.close(actualizado);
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
            celular: conflicto.celular,
            roles: conflicto.roles || [],
            es_administrativo: conflicto.es_administrativo,
            id_administrativo: null,
          });
          this.snackbar.open(
            'Esta persona ya existe en el sistema — revisá los datos y confirmá para agregarle el rol de administrativo',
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