import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { InscripcionEdicionService } from '../../services/inscripcion-edicion.service';
import { ModalidadService } from '../../../modalidad/services/modalidad.service';
import { ModalidadAcademicaResponse } from '../../../modalidad/models/modalidad.model';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { Carrera } from '../../../carreras/models/carrera.model';
import { TipoDescuentoService } from '../../../tipo-descuento/services/tipo-descuento.service';
import { TipoDescuentoResponse } from '../../../tipo-descuento/models/tipo-descuento.model';
import { DetalleProgramaAlumno } from '../../../alumno/models/detalle-programa-alumno.model';
import { InscripcionEdicionItem } from '../../models/inscripcion-edicion.model';

export interface EditarInscripcionDialogData {
  item: InscripcionEdicionItem;
}

interface CampoEstado {
  codigo: string;
  label: string;
}

@Component({
  selector: 'app-editar-inscripcion-dialog',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatDialogModule, MatIconModule, MatButtonModule, MatTooltipModule,
    MatProgressSpinnerModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatSnackBarModule,
  ],
  templateUrl: './editar-inscripcion-dialog.html',
  styleUrl: './editar-inscripcion-dialog.css',
})
export class EditarInscripcionDialogComponent implements OnInit {
  private dialogRef = inject(MatDialogRef<EditarInscripcionDialogComponent>);
  readonly data: EditarInscripcionDialogData = inject(MAT_DIALOG_DATA);
  private service = inject(InscripcionEdicionService);
  private modalidadService = inject(ModalidadService);
  private carreraService = inject(CarreraService);
  private descuentoService = inject(TipoDescuentoService);
  private snackbar = inject(MatSnackBar);

  detalle = signal<DetalleProgramaAlumno | null>(null);
  modalidades = signal<ModalidadAcademicaResponse[]>([]);
  carreras = signal<Carrera[]>([]);
  descuentos = signal<TipoDescuentoResponse[]>([]);
  isLoading = signal(true);
  guardando = signal(false);

  form = {
    id_modalidad_academica: 0,
    id_carrera: null as number | null,
    id_tipo_descuento: null as number | null,
    modulo_inicio: 1,
    estado: '',
    numero_titulo_provision: '',
    numero_formulario_descuento: '',
    motivo: '',
  };

  origen = { id_modalidad_academica: 0, id_carrera: null as number | null, id_tipo_descuento: null as number | null, modulo_inicio: 1, estado: '', numero_titulo_provision: '', numero_formulario_descuento: '' };

  estadoOptions = computed<CampoEstado[]>(() => {
    const d = this.detalle();
    if (!d) return [];
    switch (d.estado) {
      case 'postulante':
        return [
          { codigo: 'observado', label: 'Observado' },
          { codigo: 'inscrito', label: 'Inscrito' },
          { codigo: 'retirado', label: 'Retirado' },
        ];
      case 'observado':
        return [
          { codigo: 'inscrito', label: 'Inscrito' },
          { codigo: 'postulante', label: 'Postulante' },
          { codigo: 'retirado', label: 'Retirado' },
        ];
      default:
        return [];
    }
  });

  get puedeGuardar(): boolean {
    const motivoOk = (this.form.motivo ?? '').trim().length > 0;
    if (!motivoOk) return false;
    const o = this.origen;
    return (
      this.form.id_modalidad_academica !== o.id_modalidad_academica ||
      (this.form.id_carrera ?? null) !== o.id_carrera ||
      (this.form.id_tipo_descuento ?? null) !== o.id_tipo_descuento ||
      this.form.modulo_inicio !== o.modulo_inicio ||
      (!!this.form.estado && this.form.estado !== o.estado) ||
      (this.form.numero_titulo_provision ?? '').trim() !== o.numero_titulo_provision ||
      (this.form.numero_formulario_descuento ?? '').trim() !== o.numero_formulario_descuento
    );
  }

  ngOnInit(): void {
    this.service.getDetalle(this.data.item.id_detalle_programa_alumno).subscribe({
      next: (d) => {
        this.detalle.set(d);
        const idCarrera = (d as { id_carrera?: number | null }).id_carrera ?? null;
        this.form.id_modalidad_academica = d.id_modalidad_academica;
        this.form.id_carrera = idCarrera;
        this.form.id_tipo_descuento = d.id_tipo_descuento ?? null;
        this.form.modulo_inicio = d.modulo_inicio || 1;
        this.form.estado = d.estado;
        this.form.numero_titulo_provision = d.numero_titulo_provision ?? '';
        this.form.numero_formulario_descuento = d.numero_formulario_descuento ?? '';
        this.origen = {
          id_modalidad_academica: d.id_modalidad_academica,
          id_carrera: idCarrera,
          id_tipo_descuento: d.id_tipo_descuento ?? null,
          modulo_inicio: d.modulo_inicio || 1,
          estado: d.estado,
          numero_titulo_provision: d.numero_titulo_provision ?? '',
          numero_formulario_descuento: d.numero_formulario_descuento ?? '',
        };
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackbar.open('No se pudo cargar la inscripción', 'Cerrar', { duration: 3000 });
      },
    });

    this.modalidadService.getAll().subscribe({
      next: (m) => this.modalidades.set(m.filter(x => x.estado === 'activo')),
      error: () => this.snackbar.open('No se pudieron cargar las modalidades académicas (permiso faltante)', 'Cerrar', { duration: 4000 }),
    });
    this.carreraService.getAll(true).subscribe({
      next: (c) => this.carreras.set(c),
      error: () => this.snackbar.open('No se pudieron cargar las carreras (permiso faltante)', 'Cerrar', { duration: 4000 }),
    });
    this.descuentoService.getAll().subscribe({
      next: (t) => this.descuentos.set(t.filter(x => x.estado === 'activo')),
      error: () => this.snackbar.open('No se pudieron cargar los tipos de descuento (permiso faltante)', 'Cerrar', { duration: 4000 }),
    });
  }

  nombreCarreraActual(): string {
    const id = this.form.id_carrera;
    if (!id) return 'Sin carrera';
    return this.carreras().find(c => c.id_carrera === id)?.nombre
      ?? this.data.item.carrera
      ?? '—';
  }

  guardar(): void {
    if (!this.puedeGuardar || this.guardando()) return;
    this.guardando.set(true);
    const payload: Record<string, unknown> = { motivo: this.form.motivo?.trim() || null };
    if (this.form.id_modalidad_academica !== this.origen.id_modalidad_academica) {
      payload['id_modalidad_academica'] = this.form.id_modalidad_academica;
    }
    if ((this.form.id_carrera ?? null) !== this.origen.id_carrera) {
      payload['id_carrera'] = this.form.id_carrera ?? null;
    }
    if ((this.form.id_tipo_descuento ?? null) !== this.origen.id_tipo_descuento) {
      payload['id_tipo_descuento'] = this.form.id_tipo_descuento ?? null;
    }
    if (this.form.modulo_inicio !== this.origen.modulo_inicio) {
      payload['modulo_inicio'] = this.form.modulo_inicio;
    }
    if (!!this.form.estado && this.form.estado !== this.origen.estado) {
      payload['estado'] = this.form.estado;
    }
    if ((this.form.numero_titulo_provision ?? '').trim() !== this.origen.numero_titulo_provision) {
      payload['numero_titulo_provision'] = this.form.numero_titulo_provision.trim() || null;
    }
    if ((this.form.numero_formulario_descuento ?? '').trim() !== this.origen.numero_formulario_descuento) {
      payload['numero_formulario_descuento'] = this.form.numero_formulario_descuento.trim() || null;
    }

    this.service.actualizarInscripcion(this.data.item.id_detalle_programa_alumno, payload).subscribe({
      next: () => {
        this.guardando.set(false);
        this.snackbar.open('Inscripción corregida y registrada en el historial', 'Cerrar', { duration: 3500 });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando.set(false);
        this.snackbar.open(err?.error?.detail || 'Error al guardar', 'Cerrar', { duration: 5000 });
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }
}