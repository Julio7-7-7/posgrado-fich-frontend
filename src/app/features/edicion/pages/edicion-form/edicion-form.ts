import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatCheckboxModule, MatCheckboxChange } from '@angular/material/checkbox';

import { EdicionService } from '../../services/edicion.service';
import { ProgramaVersionService } from '../../../programa-version/services/programa-version.service';
import { ProgramaVersionEdicion, ProgramaVersionEdicionCreate, ModalidadType } from '../../models/edicion.model';
import { ModuloService } from '../../../modulo/services/modulo.service';
import { Modulo } from '../../../modulo/models/modulo.model';
import { EdicionSolapadaDialogComponent } from '../../components/edicion-solapada-dialog/edicion-solapada-dialog';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { aFechaString, aDate } from '../../../../core/utils/date-utils';

@Component({
  selector: 'app-edicion-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatIconModule,
    MatSnackBarModule,
    MatDatepickerModule,
    MatDialogModule,
    MatCheckboxModule,
    EdicionSolapadaDialogComponent,
  ],
  templateUrl: './edicion-form.html',
  styleUrl: './edicion-form.css',
})
export class EdicionFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private edicionService = inject(EdicionService);
  private versionService = inject(ProgramaVersionService);
  private moduloService = inject(ModuloService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);

  form: FormGroup;
  idPrograma = signal<number>(0);
  idVersion = signal<number>(0);
  idEditando: number | null = null;
  loading = signal(false);
  cargandoDatos = signal(false);
  modalidadOptions: ModalidadType[] = ['presencial', 'virtual', 'semipresencial'];
  infoVersion = signal('');
  duracionMinimaDias = signal<number | null>(null);
  tipoNombre = signal('');
  edicionesVersion = signal<ProgramaVersionEdicion[]>([]);
  // Mismo criterio que el backend (modulos.py): solo las ediciones NO
  // históricas congelan los módulos de la versión. Una vez que existe
  // alguna, ya no se pueden agregar módulos nuevos — el botón de abajo
  // deja de tener sentido y no debe mostrarse.
  tieneEdicionesNoHistoricas = computed(() => this.edicionesVersion().some(e => !e.es_historico));
  esHistorico = signal(false);
  esHistoricoBloqueado = signal(false);
  modulosActivos = signal<Modulo[]>([]);

  semestreOptions = [1, 2];
  anioOptions = computed(() => {
    const hoy = new Date().getFullYear();
    if (this.esHistorico()) {
      return Array.from({ length: 38 }, (_, i) => hoy - 30 + i);
    }
    return Array.from({ length: 11 }, (_, i) => hoy - 3 + i);
  });

  semestreSugerido = computed(() => {
    const ediciones = this.edicionesVersion().sort(
      (a, b) => b.edicion - a.edicion
    );
    const ultima = ediciones[0];
    if (!ultima) return null;
    return ultima.semestre === 1 ? 2 : 1;
  });

  anioSugerido = computed(() => {
    const ediciones = this.edicionesVersion().sort(
      (a, b) => b.edicion - a.edicion
    );
    const ultima = ediciones[0];
    if (!ultima) return null;
    return ultima.semestre === 1 ? ultima.anio : ultima.anio + 1;
  });

  get gestionPreview(): string {
    const s = this.form.get('semestre')?.value;
    const a = this.form.get('anio')?.value;
    if (s && a) return `${s}-${a}`;
    return '—';
  }

  siguienteEdicion = computed(() => {
    const ediciones = this.edicionesVersion();
    if (ediciones.length === 0) return 1;
    return Math.max(...ediciones.map(e => e.edicion)) + 1;
  });

  private edicionesSolapadas = computed(() => {
    if (this.esHistorico()) return [] as ProgramaVersionEdicion[];
    const inicio = this.form.get('fecha_inicio')?.value;
    const fin = this.form.get('fecha_fin')?.value;
    if (!inicio) return [] as ProgramaVersionEdicion[];

    const dInicio = new Date(inicio).getTime();
    const dFin = fin ? new Date(fin).getTime() : dInicio;

    return this.edicionesVersion().filter(e => {
      if (this.idEditando && e.id_programa_version_edicion === this.idEditando) return false;
      if (!e.fecha_inicio) return false;
      const eInicio = new Date(e.fecha_inicio).getTime();
      const eFin = e.fecha_fin ? new Date(e.fecha_fin).getTime() : eInicio;
      return dInicio <= eFin && dFin >= eInicio;
    });
  });

  get haySolapamiento(): boolean {
    return this.edicionesSolapadas().length > 0;
  }

  constructor() {
    this.form = this.fb.group({
      modalidad: ['presencial', Validators.required],
      semestre: [null],
      anio: [null],
      edicion: [null],
      es_historico: [false],
      fecha_inicio: [null],
      fecha_fin: [null],
      cupo_maximo: [null, [Validators.min(1)]],
      descripcion: ['', [Validators.maxLength(200)]],
      precio: [null, [Validators.min(0)]],
      matricula: [200, [Validators.min(0)]],
    });
  }

  ngOnInit(): void {
    const match = this.router.url.match(/\/versiones\/(\d+)\/ediciones/);
    if (!match) {
      this.snackbar.open('Versión no especificada', 'Cerrar', { duration: 4000 });
      this.router.navigate(['/programas']);
      return;
    }
    this.idVersion.set(+match[1]);

    const progMatch = this.router.url.match(/\/programas\/(\d+)\/versiones/);
    this.idPrograma.set(progMatch ? +progMatch[1] : 0);

    this.cargarVersion(this.idVersion());
    this.cargarEdicionesVersion(this.idVersion());
    this.suscribirFechaInicio();
    this.suscribirEsHistorico();

    const edicionId = this.route.snapshot.paramMap.get('edicionId');
    if (edicionId) {
      this.idEditando = +edicionId;
      this.cargarDatosParaEditar(this.idEditando);
    }
  }

  private cargarVersion(id: number) {
    this.versionService.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.infoVersion.set(`${data.programa.nombre_programa} — V${data.version}`);
        const tipo = data.programa.tipo_programa;
        this.duracionMinimaDias.set(tipo.duracion_minima_dias);
        this.tipoNombre.set(tipo.nombre);
      },
      error: () => this.router.navigate(['/programas']),
    });

    this.moduloService.getAll(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.modulosActivos.set(data.filter(m => m.estado === 'activo'));
      },
    });
  }

  private cargarEdicionesVersion(id: number) {
    this.edicionService.getAll(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.edicionesVersion.set(data);
        if (!this.idEditando) {
          this.form.patchValue({ edicion: this.siguienteEdicion() });
        }
      },
      error: () => {
        this.snackbar.open('Error al cargar ediciones de la versión', 'Cerrar', { duration: 4000 });
      },
    });
  }

  private cargarDatosParaEditar(id: number) {
    this.cargandoDatos.set(true);
    this.edicionService.getById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.form.patchValue(data);
        if (data.es_historico) {
          this.esHistoricoBloqueado.set(true);
        }
        this.fechaInicioValor.set(aDate(data.fecha_inicio));
        this.cargandoDatos.set(false);
      },
      error: () => {
        this.cargandoDatos.set(false);
        this.snackbar.open('Error al cargar la edición', 'Cerrar', { duration: 4000 });
        this.router.navigate(['/programas', this.idPrograma(), 'versiones', this.idVersion(), 'ediciones']);
      },
    });
  }

  filtroFechaInicio = (f: Date | null): boolean => {
    if (!f) return true;
    if (this.esHistorico()) return true;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return f >= hoy;
  };

  fechaInicioValor = signal<Date | null>(null);

  filtroFechaFin = computed(() => {
    const inicio = this.fechaInicioValor();
    const dias = this.duracionMinimaDias();

    return (f: Date | null): boolean => {
      if (!f) return false;
      if (this.esHistorico()) return true;
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      if (f < hoy) return false;

      if (inicio && dias) {
        const minFin = new Date(inicio);
        minFin.setDate(minFin.getDate() + dias);
        if (f < minFin) return false;
      }

      return true;
    };
  });

  private suscribirFechaInicio() {
    this.form.get('fecha_inicio')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => {
      this.fechaInicioValor.set(val);
    });
  }

  private suscribirEsHistorico() {
    this.form.get('es_historico')?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => {
      this.esHistorico.set(val);
    });
  }

  duracionMinimaHint(): string {
    const dias = this.duracionMinimaDias();
    if (!dias || !this.fechaInicioValor()) return '—';
    const meses = Math.round(dias / 30);
    return `mín ${dias} día${dias === 1 ? '' : 's'} (≈${meses} mes${meses === 1 ? '' : 'es'})`;
  }

  errorFechaFin(): string | null {
    if (this.esHistorico()) return null;
    const inicio = this.form.get('fecha_inicio')?.value;
    const fin = this.form.get('fecha_fin')?.value;
    const dias = this.duracionMinimaDias();

    if (!inicio || !fin || !dias) return null;

    const dInicio = new Date(inicio);
    const dFin = new Date(fin);
    if (dFin <= dInicio) return 'La fecha de fin debe ser posterior a la fecha de inicio';

    const diffDias = Math.round((dFin.getTime() - dInicio.getTime()) / 86400000);

    if (diffDias < dias) {
      return `Duración mínima: ${dias} día(s) para ${this.tipoNombre()}`;
    }
    return null;
  }

  errorGestion(): string | null {
    if (this.esHistorico()) return null;
    const semestre = this.form.get('semestre')?.value;
    const anio = this.form.get('anio')?.value;
    const fechaInicio = this.form.get('fecha_inicio')?.value;
    if (!semestre || !anio || !fechaInicio) return null;

    const mes = new Date(fechaInicio).getMonth() + 1;
    if (semestre === 1 && mes > 6) {
      return `El semestre ${semestre} no coincide con la fecha (${fechaInicio}) que está en el segundo semestre`;
    }
    if (semestre === 2 && mes <= 6) {
      return `El semestre ${semestre} no coincide con la fecha (${fechaInicio}) que está en el primer semestre`;
    }
    return null;
  }

  modalidadLabel(m: string): string {
    return m.charAt(0).toUpperCase() + m.slice(1);
  }

  guardar() {
    if (this.form.invalid) return;

    const errorFechas = this.errorFechaFin();
    if (errorFechas) {
      this.snackbar.open(errorFechas, 'Cerrar', { duration: 6000 });
      return;
    }

    const errorGestion = this.errorGestion();
    if (errorGestion) {
      this.snackbar.open(errorGestion, 'Cerrar', { duration: 6000 });
      return;
    }

    if (this.haySolapamiento) {
      const dialogRef = this.dialog.open(EdicionSolapadaDialogComponent, {
        width: '560px',
        data: {
          nuevasFechas: {
            inicio: aFechaString(this.form.value.fecha_inicio),
            fin: this.form.value.fecha_fin ? aFechaString(this.form.value.fecha_fin) : null,
          },
          ediciones: this.edicionesSolapadas().map(e => ({
            gestion: e.gestion,
            fecha_inicio: e.fecha_inicio,
            fecha_fin: e.fecha_fin,
          })),
        },
      });
      dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado: boolean) => {
        if (!confirmado) return;
        this.ejecutarGuardar();
      });
      return;
    }

    this.ejecutarGuardar();
  }

  irAModulos(): void {
    // La ruta real donde se crean módulos es el listado de la versión (el
    // alta es un diálogo ahí, no una página propia) — antes apuntaba a
    // ".../modulos/nuevo", que no existe como ruta y caía al wildcard,
    // mandando a la persona al index de la app sin ningún aviso.
    this.router.navigate(['/programas', this.idPrograma(), 'versiones', this.idVersion(), 'modulos']);
  }

  confirmarHistorico(event: MatCheckboxChange): void {
    if (event.checked) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        width: '560px',
        data: {
          titulo: 'Marcar edición como histórica',
          mensaje: this.idEditando
            ? 'Al marcar esta edición como histórica no se podrá desmarcar. La edición quedará finalizada automáticamente sin validaciones de fecha. ¿Continuar?'
            : 'Una edición marcada como histórica queda finalizada automáticamente, sin validaciones de fecha y no será ofertable normalmente. ¿Continuar?',
          color: 'warn',
        },
      });
      ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado: boolean) => {
        if (!confirmado) {
          this.form.get('es_historico')?.setValue(false);
        }
      });
    }
  }

  volverALista(): void {
    const idx = this.router.url.indexOf('/ediciones');
    if (idx !== -1) {
      this.router.navigateByUrl(this.router.url.substring(0, idx + '/ediciones'.length));
    } else {
      this.router.navigate(['/programas']);
    }
  }

  private ejecutarGuardar() {
    this.loading.set(true);
    const raw = this.form.value;

    const datos: ProgramaVersionEdicionCreate = {
      id_programa_version: this.idVersion(),
      modalidad: raw.modalidad,
      es_historico: raw.es_historico || undefined,
      edicion: raw.edicion || undefined,
      semestre: raw.semestre || undefined,
      anio: raw.anio || undefined,
      fecha_inicio: raw.fecha_inicio ? aFechaString(raw.fecha_inicio) : null,
      fecha_fin: raw.fecha_fin ? aFechaString(raw.fecha_fin) : null,
      cupo_maximo: raw.cupo_maximo ?? undefined,
      descripcion: raw.descripcion || null,
      precio: raw.precio ?? undefined,
      matricula: raw.matricula ?? undefined,
    };

    const peticion = this.idEditando
      ? this.edicionService.update(this.idEditando, datos)
      : this.edicionService.create(datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.loading.set(false);
        const mensaje = this.idEditando ? 'Edición actualizada con éxito' : 'Edición creada con éxito';
        this.snackbar.open(mensaje, 'OK', { duration: 3000 });
        this.router.navigate(['/programas', this.idPrograma(), 'versiones', this.idVersion(), 'ediciones'], { replaceUrl: true });
      },
      error: (err) => {
        this.loading.set(false);
        const detalle = err.error?.detail;
        const mensaje = Array.isArray(detalle)
          ? detalle.map((d: any) => d.msg || JSON.stringify(d)).join(' | ')
          : detalle || 'Ocurrió un error al procesar la solicitud';
        this.snackbar.open(mensaje, 'Cerrar', { duration: 8000 });
      },
    });
  }

}
