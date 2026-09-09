import { Component, OnInit, signal, inject, DestroyRef, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, switchMap, catchError, of, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { DocenteService } from '../../services/docente.service';
import { Docente, DocenteCreate, PersonaDocenteBuscar } from '../../models/docente.model';
import { CredencialesDocenteDialog } from './credenciales-docente.dialog';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { inicialesNombre } from '../../../../core/utils/nombre-utils';

@Component({
  selector: 'app-docente-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatIconModule,
    MatSnackBarModule,
    MatDialogModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './docente-form.html',
  styleUrl: './docente-form.css'
})
export class DocenteFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(DocenteService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);

  inicialesNombre = inicialesNombre;

  form: FormGroup;
  idEditando: number | null = null;
  loading = signal(false);
  cargandoDatos = signal(false);

  termino = signal('');
  resultados = signal<PersonaDocenteBuscar[]>([]);
  buscando = signal(false);
  persona = signal<PersonaDocenteBuscar | null>(null);
  buscarBusqueda = computed(() => this.termino().trim().length >= 2);
  sinResultados = computed(() => this.buscarBusqueda() && !this.buscando() && this.resultados().length === 0);
  esVinculacion = computed(() => !this.idEditando && !!this.persona());

  private busqueda$ = new Subject<string>();

  constructor() {
    this.form = this.fb.group({
      ci: ['', [Validators.required, Validators.minLength(5)]],
      nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      apellido: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      genero: [null],
      extension: [null],
      grado: [null],
      titulo: [null, [Validators.maxLength(100)]],
      celular: [null, [Validators.maxLength(20), Validators.pattern('^[0-9]+$')]],
      correo: ['', [Validators.required, Validators.email]],
      estado: ['activo', Validators.required],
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
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.idEditando = +id;
      this.cargarDatosParaEditar(this.idEditando);
      return;
    }

    this.busqueda$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((q) => {
          const term = q.trim();
          if (term.length < 2) {
            this.resultados.set([]);
            this.buscando.set(false);
            return of([] as PersonaDocenteBuscar[]);
          }
          this.buscando.set(true);
          return this.service.buscarPersonas(term).pipe(
            tap(() => this.buscando.set(false)),
            catchError(() => {
              this.buscando.set(false);
              return of([] as PersonaDocenteBuscar[]);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => this.resultados.set(res));
  }

  onBuscarInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.onBuscar(value);
  }

  onBuscar(value: string) {
    this.termino.set(value);
    this.busqueda$.next(value);
  }

  limpiarBusqueda() {
    this.termino.set('');
    this.resultados.set([]);
    this.busqueda$.next('');
  }

  nombreDe(p: PersonaDocenteBuscar): string {
    return [p.apellido, p.nombre].filter((n) => !!n).join(' ').trim() || p.email;
  }

  seleccionarPersona(p: PersonaDocenteBuscar) {
    if (p.es_docente && p.id_docente) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        width: '440px',
        data: {
          titulo: 'Ya es docente',
          mensaje: `${this.nombreDe(p)} ya está registrado como docente. ¿Desea abrir su ficha para editarla?`,
        },
      });
      ref.afterClosed().subscribe((ok) => {
        if (ok) this.router.navigate(['/docentes/editar', p.id_docente]);
      });
      return;
    }

    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '440px',
      data: {
        titulo: 'Asignar rol de docente',
        mensaje: `“${this.nombreDe(p)}” ya existe en el sistema. ¿Desea asignarle el rol de docente y completar sus datos?`,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) this.vincularPersona(p);
    });
  }

  private vincularPersona(p: PersonaDocenteBuscar) {
    this.persona.set(p);
    this.form.patchValue({
      ci: p.ci ?? '',
      nombre: p.nombre ?? '',
      apellido: p.apellido ?? '',
      genero: (p.genero as 'masculino' | 'femenino' | null) ?? null,
      celular: p.celular ?? null,
      correo: p.email,
    });
    this.form.get('ci')?.disable();
    this.form.get('nombre')?.disable();
    this.form.get('apellido')?.disable();
    this.form.get('correo')?.disable();
  }

  cambiarPersona() {
    this.persona.set(null);
    this.limpiarBusqueda();
    this.form.get('ci')?.enable();
    this.form.get('nombre')?.enable();
    this.form.get('apellido')?.enable();
    this.form.get('correo')?.enable();
  }

  irAAgregarNuevo() {
    this.cambiarPersona();
  }

  private cargarDatosParaEditar(id: number) {
    this.cargandoDatos.set(true);
    this.service.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.form.patchValue(data);
        this.cargandoDatos.set(false);
      },
      error: () => {
        this.cargandoDatos.set(false);
        this.snackbar.open('Error al cargar los datos del registro', 'Cerrar', { duration: 4000 });
        this.router.navigate(['/docentes']);
      }
    });
  }

  guardar() {
    if (this.form.invalid) return;

    this.loading.set(true);
    const raw = this.form.getRawValue() as DocenteCreate;
    const datos: DocenteCreate = this.esVinculacion()
      ? { ...raw, id_usuario: this.persona()!.id_usuario }
      : raw;

    const peticion = this.idEditando
      ? this.service.update(this.idEditando, datos)
      : this.service.create(datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resp: Docente) => {
        this.loading.set(false);

        if (!this.idEditando && resp.password_inicial) {
          this.snackbar.open('Docente creado con éxito', 'OK', { duration: 3000 });
          this.dialog.open(CredencialesDocenteDialog, {
            data: {
              nombre: resp.nombre,
              email: resp.email_login || resp.correo,
              password: resp.password_inicial,
            },
            width: '460px',
            disableClose: true,
          });
          this.router.navigate(['/docentes'], { replaceUrl: true });
          return;
        }

        const mensaje = this.idEditando
          ? 'Docente actualizado con éxito'
          : this.esVinculacion()
            ? `Rol docente asignado a ${raw.correo}`
            : 'Docente creado con éxito';
        this.snackbar.open(mensaje, 'OK', { duration: 3000 });
        this.router.navigate(['/docentes'], { replaceUrl: true });
      },
      error: (err) => {
        this.loading.set(false);
        this.snackbar.open(
          err.error?.detail || 'Ocurrió un error al procesar la solicitud',
          'Cerrar',
          { duration: 4000 }
        );
      }
    });
  }
}
