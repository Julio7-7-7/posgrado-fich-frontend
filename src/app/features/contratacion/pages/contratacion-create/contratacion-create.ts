import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, of } from 'rxjs';
import { map, startWith, debounceTime } from 'rxjs/operators';

import { MAT_DIALOG_DATA, MatDialogRef, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatDividerModule } from '@angular/material/divider';
import { MatSelectModule } from '@angular/material/select';

import { ContratacionService } from '../../services/contratacion.service';
import { ContratacionDocente } from '../../models/contratacion.model';
import { DocenteService } from '../../../docente/services/docente.service';
import { DocenteFormComponent } from '../../../docente/pages/docente-form/docente-form';
import { DetalleService } from '../../../detalle-programa-modulo/services/detalle.service';
import { ProgramaService } from '../../../programa/services/programa.service';
import { ProgramaVersionService } from '../../../programa-version/services/programa-version.service';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { DetalleProgramaModulo } from '../../../detalle-programa-modulo/models/detalle.model';
import { Docente } from '../../../docente/models/docente.model';
import { Programa } from '../../../programa/models/programa.model';
import { ProgramaVersion } from '../../../programa-version/models/programa-version.model';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { nombreCompleto, coincideNombre } from '../../../../core/utils/nombre-utils';

export interface ContratacionCreateDialogData {
  id_detalle_modulo?: number;
}

@Component({
  selector: 'app-contratacion-create',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule, MatInputModule, MatButtonModule,
    MatIconModule, MatSnackBarModule,
    MatProgressSpinnerModule, MatAutocompleteModule, MatDividerModule,
    MatSelectModule,
  ],
  templateUrl: './contratacion-create.html',
  styleUrl: './contratacion-create.css',
})
export class ContratacionCreateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(ContratacionService);
  private docenteService = inject(DocenteService);
  private detalleService = inject(DetalleService);
  private programaService = inject(ProgramaService);
  private versionService = inject(ProgramaVersionService);
  private edicionService = inject(EdicionService);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private dialogRef = inject(MatDialogRef<ContratacionCreateComponent, ContratacionDocente>);
  private dialog = inject(MatDialog);

  data: ContratacionCreateDialogData | null = inject(MAT_DIALOG_DATA);

  nombreCompleto = nombreCompleto;

  form: FormGroup;
  programas = signal<Programa[]>([]);
  versiones = signal<ProgramaVersion[]>([]);
  ediciones = signal<ProgramaVersionEdicion[]>([]);
  docentes = signal<Docente[]>([]);
  detalles = signal<DetalleProgramaModulo[]>([]);
  loading = signal(false);
  loadingDatos = signal(true);

  programaControl = new FormControl('');
  docenteControl = new FormControl('');
  moduloControl = new FormControl('');

  selectedPrograma = signal<Programa | null>(null);
  selVersion = signal<number | null>(null);
  selEdicion = signal<number | null>(null);
  selectedDocente = signal<Docente | null>(null);
  selectedModulo = signal<DetalleProgramaModulo | null>(null);

  filteredProgramas$: Observable<Programa[]> = of([]);
  filteredDocentes$: Observable<Docente[]> = of([]);

  versionesDelPrograma = computed(() =>
    this.versiones().filter(v => v.id_programa === this.selectedPrograma()?.id_programa));

  edicionesDeVersion = computed(() =>
    this.ediciones().filter(e => e.id_programa_version === this.selVersion()));

  constructor() {
    this.form = this.fb.group({
      id_docente: [null, Validators.required],
      id_detalle_modulo: [null, Validators.required],
      monto: [null],
    });
  }

  ngOnInit(): void {
    this.programaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.programas.set(data.filter(p => p.estado === 'activo'));
        this.verificarCarga();
      },
      error: () => this.verificarCarga(),
    });

    this.versionService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.versiones.set(data);
        this.verificarCarga();
      },
      error: () => this.verificarCarga(),
    });

    this.edicionService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.ediciones.set(data);
        this.verificarCarga();
      },
      error: () => this.verificarCarga(),
    });

    this.docenteService.getAll('activo').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.docentes.set(data);
        this.verificarCarga();
      },
      error: () => this.verificarCarga(),
    });

    this.filteredProgramas$ = this.programaControl.valueChanges.pipe(
      startWith(''),
      debounceTime(100),
      map(value => this._filterProgramas(value ?? '')),
    );

    this.filteredDocentes$ = this.docenteControl.valueChanges.pipe(
      startWith(''),
      debounceTime(100),
      map(value => this._filterDocentes(value ?? '')),
    );
  }

  private countCargados = 0;
  private verificarCarga(): void {
    this.countCargados++;
    if (this.countCargados >= 4) {
      this.loadingDatos.set(false);

      const preSelectedId = this.data?.id_detalle_modulo;
      if (preSelectedId) {
        this.detalleService.getById(preSelectedId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (d) => {
            const p = this.programas().find(p => p.id_programa === d.id_programa);
            if (!p) return;
            this.seleccionarPrograma(p);
            this.selVersion.set(d.id_programa_version);
            this.seleccionarEdicion(d.id_programa_version_edicion, () => this.seleccionarModulo(d));
          },
        });
      }
    }
  }

  private _filterProgramas(value: string): Programa[] {
    const q = value.toLowerCase().trim();
    const all = this.programas();
    if (!q) return all.slice(0, 5);
    return all.filter(p =>
      p.nombre_programa.toLowerCase().includes(q)
    );
  }

  private _filterDocentes(value: string): Docente[] {
    const q = value.toLowerCase().trim();
    const all = this.docentes();
    if (!q) return all.slice(0, 5);
    return all.filter(d =>
      coincideNombre(d, q) || d.ci.includes(q)
    );
  }

  seleccionarPrograma(p: Programa | null): void {
    if (!p) return;
    this.selectedPrograma.set(p);
    this.programaControl.setValue(p.nombre_programa);
    this.selVersion.set(null);
    this.selEdicion.set(null);
    this.detalles.set([]);
    this.limpiarModulo();
  }

  limpiarPrograma(): void {
    this.selectedPrograma.set(null);
    this.programaControl.setValue('');
    this.selVersion.set(null);
    this.selEdicion.set(null);
    this.detalles.set([]);
    this.limpiarModulo();
  }

  onVersionChange(id: number | null): void {
    this.selVersion.set(id);
    this.selEdicion.set(null);
    this.detalles.set([]);
    this.limpiarModulo();
  }

  seleccionarEdicion(id: number | null, luego?: () => void): void {
    this.selEdicion.set(id);
    this.limpiarModulo();
    if (!id) {
      this.detalles.set([]);
      return;
    }
    this.detalleService.getAll(id, undefined, true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        this.detalles.set(data);
        if (luego) luego();
      },
    });
  }

  filteredDetalles(): DetalleProgramaModulo[] {
    const q = (this.moduloControl.value ?? '').toLowerCase().trim();
    const all = this.detalles();
    if (!q) return all.slice(0, 10);
    return all.filter(d => {
      const label = this.searchLabel(d);
      return label.includes(q);
    });
  }

  private searchLabel(d: DetalleProgramaModulo): string {
    return [
      d.modulo.nombre_modulo,
      d.modulo.sigla,
      `V${d.programa_version_numero}`,
      `E${d.edicion}`,
      `#${d.orden}`,
    ].join(' ').toLowerCase();
  }

  irANuevoDocente(): void {
    const ref = this.dialog.open(DocenteFormComponent, { width: '820px', maxWidth: '95vw', data: null });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((nuevo: Docente | undefined) => {
      if (!nuevo) return;
      this.docentes.update(lista => [...lista, nuevo]);
      this.seleccionarDocente(nuevo);
    });
  }

  seleccionarDocente(d: Docente | null): void {
    if (!d) return;
    this.selectedDocente.set(d);
    this.docenteControl.setValue(`${d.nombre} ${d.apellido} — ${d.ci} ${d.expedido}`);
    this.form.patchValue({ id_docente: d.id_docente });
  }

  limpiarDocente(): void {
    this.selectedDocente.set(null);
    this.docenteControl.setValue('');
    this.form.patchValue({ id_docente: null });
  }

  seleccionarModulo(d: DetalleProgramaModulo): void {
    this.selectedModulo.set(d);
    this.moduloControl.setValue(this.detalleLabel(d));
    this.form.patchValue({ id_detalle_modulo: d.id_detalle_programa_modulo });
  }

  limpiarModulo(): void {
    this.selectedModulo.set(null);
    this.moduloControl.setValue('');
    this.form.patchValue({ id_detalle_modulo: null });
  }

  detalleLabel(d: DetalleProgramaModulo): string {
    return `V${d.programa_version_numero} E${d.edicion} · #${d.orden} ${d.modulo.nombre_modulo} (${d.modulo.sigla})`;
  }

  guardar(): void {
    if (this.form.invalid) {
      if (!this.selectedDocente()) {
        this.docenteControl.markAsTouched();
        this.docenteControl.setErrors({ required: true });
      }
      if (!this.selectedModulo()) {
        this.moduloControl.markAsTouched();
        this.moduloControl.setErrors({ required: true });
      }
      return;
    }

    this.loading.set(true);
    this.service.create(this.form.value).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => {
        this.snackbar.open('Contratación creada correctamente', 'OK', { duration: 3000 });
        this.dialogRef.close(res);
      },
      error: (err) => {
        this.snackbar.open(err.error?.detail || 'Error al crear contratación', 'Cerrar', { duration: 4000 });
        this.loading.set(false);
      },
    });
  }
}
