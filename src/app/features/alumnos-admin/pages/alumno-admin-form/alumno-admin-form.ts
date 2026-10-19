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
import { MatDatepickerModule } from '@angular/material/datepicker';

import { AlumnosAdminService } from '../../services/alumnos-admin.service';
import { AlumnoAdmin, AlumnoAdminCreate } from '../../models/alumnos-admin.model';
import { AlumnoBuscarResponse } from '../../../alumno/models/alumno.model';
import { EDAD_MINIMA_ANIOS, edadMinimaValidator } from '../../../../core/utils/edad-utils';

const CAMPOS_PERSONA = ['ci', 'pasaporte', 'expedido', 'nombre', 'apellido', 'genero', 'celular', 'correo'] as const;

@Component({
  selector: 'app-alumno-admin-form',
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
    MatDatepickerModule,
  ],
  templateUrl: './alumno-admin-form.html',
  styleUrl: './alumno-admin-form.css'
})
export class AlumnoAdminFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(AlumnosAdminService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialogRef = inject(MatDialogRef<AlumnoAdminFormComponent>);

  data: AlumnoAdmin | null = inject(MAT_DIALOG_DATA);

  form: FormGroup;
  loading = signal(false);

  private busqueda$ = new Subject<string>();
  private busquedaSeq = 0;
  terminoBusqueda = signal('');
  buscando = signal(false);
  resultadosBusqueda = signal<AlumnoBuscarResponse[]>([]);
  personaVinculada = signal<AlumnoBuscarResponse | null>(null);
  private confirmarVinculo = signal(false);

  readonly expedidos = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TJ', 'BN', 'PD'];
  readonly EDAD_MINIMA_ANIOS = EDAD_MINIMA_ANIOS;

  constructor() {
    this.form = this.fb.group({
      ci: [this.data?.ci ?? ''],
      pasaporte: [this.data?.pasaporte ?? ''],
      expedido: [this.data?.expedido ?? null],
      nombre: [this.data?.nombre ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      apellido: [this.data?.apellido ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      genero: [this.data?.genero ?? null, Validators.required],
      celular: [this.data?.celular ?? null, [Validators.maxLength(20), Validators.pattern('^[0-9]+$')]],
      correo: [this.data?.correo ?? '', [Validators.required, Validators.email]],
      fecha_nacimiento: [this.data?.fecha_nacimiento ? new Date(this.data.fecha_nacimiento) : null, edadMinimaValidator()],
      direccion: [this.data?.direccion ?? null],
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

  seleccionarPersona(persona: AlumnoBuscarResponse): void {
    this.form.patchValue({
      ci: persona.ci,
      pasaporte: persona.pasaporte,
      expedido: persona.expedido,
      nombre: persona.nombre,
      apellido: persona.apellido,
      genero: persona.genero,
      celular: persona.celular,
      correo: persona.email,
      fecha_nacimiento: persona.fecha_nacimiento ? new Date(persona.fecha_nacimiento) : null,
      direccion: persona.direccion,
    });
    for (const campo of CAMPOS_PERSONA) this.form.get(campo)?.disable();
    this.personaVinculada.set(persona);
    this.confirmarVinculo.set(true);
    this.resultadosBusqueda.set([]);
    this.terminoBusqueda.set('');
  }

  quitarVinculo(): void {
    for (const campo of CAMPOS_PERSONA) this.form.get(campo)?.enable();
    this.form.patchValue({ ci: '', pasaporte: '', expedido: null, nombre: '', apellido: '', genero: null, celular: null, correo: '' });
    this.personaVinculada.set(null);
    this.confirmarVinculo.set(false);
  }

  private fechaNacimientoIso(): string | null {
    const d = this.form.getRawValue().fecha_nacimiento;
    if (!d) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  guardar() {
    if (this.form.invalid) return;
    if (!this.data && !this.form.getRawValue().ci && !this.form.getRawValue().pasaporte) {
      this.snackbar.open('Indicá al menos CI o pasaporte', 'Cerrar', { duration: 4000 });
      return;
    }

    this.loading.set(true);
    const datos = {
      ...this.form.getRawValue(),
      fecha_nacimiento: this.fechaNacimientoIso(),
      confirmar_vinculo: this.confirmarVinculo(),
    } as AlumnoAdminCreate;

    const peticion = this.data
      ? this.service.update(this.data.id_alumno, datos)
      : this.service.create(datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado) => {
        this.loading.set(false);
        const mensaje = this.data
          ? 'Estudiante actualizado con éxito'
          : 'Estudiante creado con éxito';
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
            pasaporte: null,
            expedido: conflicto.expedido,
            nombre: conflicto.nombre,
            apellido: conflicto.apellido,
            fecha_nacimiento: null,
            genero: conflicto.genero,
            celular: conflicto.celular,
            direccion: null,
            roles: conflicto.roles || [],
            es_alumno: conflicto.es_alumno,
            id_alumno: null,
          });
          this.snackbar.open(
            'Esta persona ya existe en el sistema — revisá los datos y confirmá para agregarle el rol de estudiante',
            'Cerrar',
            { duration: 6000 },
          );
          return;
        }
        const mensaje = typeof err.error?.detail === 'string' ? err.error.detail : 'Ocurrió un error al procesar la solicitud';
        this.snackbar.open(mensaje, 'Cerrar', { duration: 4000 });
      }
    });
  }
}
