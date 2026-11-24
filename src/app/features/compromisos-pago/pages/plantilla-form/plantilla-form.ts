import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { QuillEditorComponent } from 'ngx-quill';
import type Quill from 'quill';

import { PlantillaCompromisoPagoService } from '../../services/plantilla-compromiso-pago.service';
import { CampoFusionMenuComponent } from '../../components/campo-fusion-menu/campo-fusion-menu';
import { TipoProgramaService } from '../../../tipo-programa/services/tipo-programa.service';
import { TipoDescuentoService } from '../../../alumno/services/tipo-descuento.service';
import { TipoPrograma } from '../../../tipo-programa/models/tipo-programa.model';
import { TipoDescuento } from '../../../alumno/models/tipo-descuento.model';
import { extraerMensajeError } from '../../../../core/utils/error-utils';

@Component({
  selector: 'app-plantilla-form',
  standalone: true,
  imports: [
    CommonModule, RouterModule, FormsModule, MatButtonModule, MatIconModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule,
    MatProgressSpinnerModule, QuillEditorComponent, CampoFusionMenuComponent,
  ],
  templateUrl: './plantilla-form.html',
  styleUrl: './plantilla-form.css',
})
export class PlantillaFormComponent implements OnInit {
  private service = inject(PlantillaCompromisoPagoService);
  private tipoProgramaService = inject(TipoProgramaService);
  private tipoDescuentoService = inject(TipoDescuentoService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private snackbar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  private quill: Quill | null = null;

  esNueva = signal(true);
  idPlantilla = signal<number | null>(null);
  cargando = signal(true);
  guardando = signal(false);

  tiposPrograma = signal<TipoPrograma[]>([]);
  tiposDescuento = signal<TipoDescuento[]>([]);

  idTipoPrograma: number | null = null;
  idTipoDescuento: number | null = null; // null = variante "sin beca"
  nombre = '';

  ngOnInit(): void {
    this.tipoProgramaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => this.tiposPrograma.set(data),
      error: () => this.snackbar.open('Error al cargar tipos de programa', 'Cerrar', { duration: 4000 }),
    });
    this.tipoDescuentoService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => this.tiposDescuento.set(data),
      error: () => this.snackbar.open('Error al cargar tipos de descuento', 'Cerrar', { duration: 4000 }),
    });

    const param = this.route.snapshot.paramMap.get('id');
    if (!param || param === 'nueva') {
      this.esNueva.set(true);
      this.cargando.set(false);
      return;
    }

    this.esNueva.set(false);
    const id = Number(param);
    this.idPlantilla.set(id);
    this.service.listar().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: plantillas => {
        const encontrada = plantillas.find(p => p.id_plantilla_compromiso_pago === id);
        if (encontrada) {
          this.idTipoPrograma = encontrada.id_tipo_programa;
          this.idTipoDescuento = encontrada.id_tipo_descuento;
          this.nombre = encontrada.nombre;
          this.quill?.clipboard.dangerouslyPasteHTML(encontrada.contenido_html);
        }
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.snackbar.open('No se pudo cargar la plantilla', 'Cerrar', { duration: 4000 });
      },
    });
  }

  onEditorCreated(quill: Quill): void {
    this.quill = quill;
  }

  insertarCampo(token: string): void {
    if (!this.quill) return;
    const texto = `{{${token}}}`;
    const seleccion = this.quill.getSelection(true);
    const indice = seleccion ? seleccion.index : this.quill.getLength();
    this.quill.insertText(indice, texto, { background: '#fde68a' });
    this.quill.setSelection(indice + texto.length, 0);
  }

  guardar(): void {
    if (!this.idTipoPrograma || !this.nombre.trim() || !this.quill) {
      this.snackbar.open('Completá tipo de programa y nombre', 'Cerrar', { duration: 4000 });
      return;
    }
    const contenidoHtml = this.quill.root.innerHTML;
    this.guardando.set(true);

    const datos = {
      id_tipo_programa: this.idTipoPrograma,
      id_tipo_descuento: this.idTipoDescuento,
      nombre: this.nombre.trim(),
      contenido_html: contenidoHtml,
    };

    const peticion = this.esNueva()
      ? this.service.crear(datos)
      : this.service.editar(this.idPlantilla()!, datos);

    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.snackbar.open('Plantilla guardada', 'OK', { duration: 3000 });
        this.router.navigate(['/compromisos-pago/plantillas']);
      },
      error: err => {
        this.guardando.set(false);
        this.snackbar.open(extraerMensajeError(err, 'Error al guardar la plantilla'), 'Cerrar', { duration: 4000 });
      },
    });
  }
}
