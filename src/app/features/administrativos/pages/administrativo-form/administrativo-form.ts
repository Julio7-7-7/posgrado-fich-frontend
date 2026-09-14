import { Component, OnInit, signal, inject, DestroyRef, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, Observable, debounceTime, distinctUntilChanged, switchMap, catchError, of, tap } from 'rxjs';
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
import { MatCheckboxModule } from '@angular/material/checkbox';

import { AdministrativoService } from '../../services/administrativo.service';
import { Administrativo, AdministrativoCreate, PersonaAdministrativoBuscar } from '../../models/administrativo.model';
import { RolesService } from '../../../roles/services/roles.service';
import { RolResponse } from '../../../roles/models/roles.model';
import { CredencialesAdministrativoDialog } from './credenciales-administrativo.dialog';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { inicialesNombre } from '../../../../core/utils/nombre-utils';

@Component({
  selector: 'app-administrativo-form',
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
    MatCheckboxModule,
  ],
  templateUrl: './administrativo-form.html',
  styleUrl: './administrativo-form.css'
})
export class AdministrativoFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(AdministrativoService);
  private rolesService = inject(RolesService);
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

  roles = signal<RolResponse[]>([]);
  rolesSeleccionados = signal<number[]>([]);
  rolBase = computed(() => this.roles().find((r) => r.nombre === 'alumno') ?? null);

  termino = signal('');
  resultados = signal<PersonaAdministrativoBuscar[]>([]);
  buscando = signal(false);
  persona = signal<PersonaAdministrativoBuscar | null>(null);
  buscarBusqueda = computed(() => this.termino().trim().length >= 2);
  sinResultados = computed(() => this.buscarBusqueda() && !this.buscando() && this.resultados().length === 0);
  esVinculacion = computed(() => !this.idEditando && !!this.persona());

  rolesSistema = computed(() => this.roles().filter((r) => r.nombre !== 'alumno'));
  rolesSeleccionadosCount = computed(() => this.rolesSeleccionados().length);

  private busqueda$ = new Subject<string>();

  readonly extensiones = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TRJ', 'BN', 'PD'];

  constructor() {
    this.form = this.fb.group({
      ci: ['', [Validators.required, Validators.minLength(5)]],
      extension: [null],
      nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      apellido: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      celular: [null, [Validators.maxLength(20), Validators.pattern('^[0-9]+$')]],
      correo: ['', [Validators.required, Validators.email]],
      cargo: [null],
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
      this.cargarRoles()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.cargarDatosParaEditar(this.idEditando!));
      return;
    }

    this.cargarRoles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();

    this.busqueda$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((q) => {
          const term = q.trim();
          if (term.length < 2) {
            this.resultados.set([]);
            this.buscando.set(false);
            return of([] as PersonaAdministrativoBuscar[]);
          }
          this.buscando.set(true);
          return this.service.buscarPersonas(term).pipe(
            tap(() => this.buscando.set(false)),
            catchError(() => {
              this.buscando.set(false);
              return of([] as PersonaAdministrativoBuscar[]);
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => this.resultados.set(res));
  }

  private cargarRoles(): Observable<any> {
    return this.rolesService.getAll().pipe(
      tap((roles) => {
        this.roles.set(roles);
        const base = roles.find((r) => r.nombre === 'alumno');
        if (base && !this.rolesSeleccionados().includes(base.id_rol)) {
          this.rolesSeleccionados.set([...this.rolesSeleccionados(), base.id_rol]);
        }
      }),
    );
  }

  rolSeleccionado(id: number): boolean {
    return this.rolesSeleccionados().includes(id);
  }

  toggleRol(id: number): void {
    if (this.rolBase()?.id_rol === id) return;
    const actuales = this.rolesSeleccionados();
    this.rolesSeleccionados.set(
      actuales.includes(id) ? actuales.filter(x => x !== id) : [...actuales, id],
    );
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

  nombreDe(p: PersonaAdministrativoBuscar): string {
    return [p.apellido, p.nombre].filter((n) => !!n).join(' ').trim() || p.email;
  }

  seleccionarPersona(p: PersonaAdministrativoBuscar) {
    if (p.es_administrativo && p.id_administrativo) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        width: '440px',
        data: {
          titulo: 'Ya es administrativo',
          mensaje: `${this.nombreDe(p)} ya está registrado como administrativo. ¿Desea abrir su ficha para editarla?`,
        },
      });
      ref.afterClosed().subscribe((ok) => {
        if (ok) this.router.navigate(['/administrativos/editar', p.id_administrativo]);
      });
      return;
    }

    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '440px',
      data: {
        titulo: 'Registrar administrativo',
        mensaje: `“${this.nombreDe(p)}” ya existe en el sistema. ¿Desea registrarlo como administrativo y completar sus datos?`,
      },
    });
    ref.afterClosed().subscribe((ok) => {
      if (ok) this.vincularPersona(p);
    });
  }

  private vincularPersona(p: PersonaAdministrativoBuscar) {
    this.persona.set(p);
    this.form.patchValue({
      ci: p.ci ?? '',
      extension: p.extension ?? null,
      nombre: p.nombre ?? '',
      apellido: p.apellido ?? '',
      celular: p.celular ?? null,
      correo: p.email,
    });
    this.form.get('ci')?.disable();
    this.form.get('extension')?.disable();
    this.form.get('nombre')?.disable();
    this.form.get('apellido')?.disable();
    this.form.get('correo')?.disable();
  }

  cambiarPersona() {
    this.persona.set(null);
    this.limpiarBusqueda();
    this.form.get('ci')?.enable();
    this.form.get('extension')?.enable();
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
        this.form.patchValue({
          ci: data.ci,
          extension: data.extension ?? null,
          nombre: data.nombre,
          apellido: data.apellido,
          celular: data.celular,
          correo: data.correo,
          cargo: data.cargo ?? '',
          estado: data.estado,
        });
        const rolIds = new Set<number>((data.roles ?? [])
          .map((n) => this.roles().find((r) => r.nombre === n)?.id_rol)
          .filter((id): id is number => !!id));
        const base = this.rolBase();
        if (base) rolIds.add(base.id_rol);
        this.rolesSeleccionados.set([...rolIds]);
        this.cargandoDatos.set(false);
      },
      error: () => {
        this.cargandoDatos.set(false);
        this.snackbar.open('Error al cargar los datos del registro', 'Cerrar', { duration: 4000 });
        this.router.navigate(['/administrativos']);
      }
    });
  }

  guardar() {
    if (this.form.invalid) return;

    const rolBase = this.rolBase()?.id_rol;
    const sinBase = this.rolesSeleccionados().filter((id) => id !== rolBase);
    if (sinBase.length === 0) {
      this.snackbar.open('Seleccioná al menos un rol, además de la cuenta de estudiante', 'Cerrar', { duration: 3500 });
      return;
    }

    this.loading.set(true);

    const raw = this.form.getRawValue() as AdministrativoCreate;
    let datos: AdministrativoCreate = { ...raw, roles: this.rolesSeleccionados() };
    if (!this.idEditando && this.esVinculacion()) {
      datos = { ...datos, id_usuario: this.persona()!.id_usuario };
    }

    const peticion = this.idEditando
      ? this.service.update(this.idEditando, datos)
      : this.service.create(datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resp: Administrativo) => {
        this.loading.set(false);

        if (!this.idEditando && resp.password_inicial) {
          this.snackbar.open('Administrativo creado con éxito', 'OK', { duration: 3000 });
          this.dialog.open(CredencialesAdministrativoDialog, {
            data: {
              nombre: resp.nombre,
              email: resp.email_login || resp.correo,
              password: resp.password_inicial,
            },
            width: '460px',
            disableClose: true,
          });
          this.router.navigate(['/administrativos'], { replaceUrl: true });
          return;
        }

        const mensaje = this.idEditando
          ? 'Administrativo actualizado con éxito'
          : raw.ci
            ? 'Administrativo registrado con éxito'
            : 'Administrativo creado con éxito';
        this.snackbar.open(mensaje, 'OK', { duration: 3000 });
        this.router.navigate(['/administrativos'], { replaceUrl: true });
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