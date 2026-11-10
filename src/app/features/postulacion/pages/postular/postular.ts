import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { ModalidadAcademicaService } from '../../../alumno/services/modalidad-academica.service';
import { TipoDescuentoService } from '../../../alumno/services/tipo-descuento.service';
import { CarreraService } from '../../../carreras/services/carrera.service';
import { PostulacionService } from '../../services/postulacion.service';
import { ModalidadAcademica } from '../../../alumno/models/modalidad-academica.model';
import { TipoDescuento } from '../../../alumno/models/tipo-descuento.model';
import { Carrera } from '../../../carreras/models/carrera.model';
import { RequisitoResumen } from '../../../alumno/models/modalidad-academica.model';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { PostulacionResponse } from '../../models/postulacion.model';
import { mediaUrl } from '../../../../core/services/media.service';
import { fotoEdicion } from '../../../../core/utils/foto-utils';
import { UploadBoxComponent } from '../../../../shared/components/upload-box/upload-box';
import { TurnstileWidgetComponent } from '../../../../shared/components/turnstile-widget/turnstile-widget';
import { EDAD_MINIMA_ANIOS, cumpleEdadMinima } from '../../../../core/utils/edad-utils';

const MIN_EDAD_ANIOS = EDAD_MINIMA_ANIOS;

@Component({
  selector: 'app-postular',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterModule,
    MatCardModule, MatButtonModule, MatIconModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatDatepickerModule, MatNativeDateModule,
    MatDividerModule, MatTooltipModule, MatProgressSpinnerModule, MatProgressBarModule,
    MatSnackBarModule, UploadBoxComponent, TurnstileWidgetComponent,
  ],
  templateUrl: './postular.html',
  styleUrl: './postular.css',
})
export class PostularComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private edicionService = inject(EdicionService);
  private modalidadService = inject(ModalidadAcademicaService);
  private descuentoService = inject(TipoDescuentoService);
  private carreraService = inject(CarreraService);
  private postulacionService = inject(PostulacionService);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);

  edicion = signal<ProgramaVersionEdicion | null>(null);
  modalidades = signal<ModalidadAcademica[]>([]);
  tiposDescuento = signal<TipoDescuento[]>([]);
  carreras = signal<Carrera[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  formTocado = signal(false);
  mediaUrl = mediaUrl;
  fotoEdicion = fotoEdicion;

  currentStep = signal(1);
  postulacion = signal<PostulacionResponse | null>(null);
  private idEdicion = 0;
  private token = '';

  // Paso 2 — datos personales (sin password: no se crea cuenta todavía)
  email = '';
  ci = '';
  expedido = '';
  pasaporte = '';
  nombre = '';
  apellido = '';
  fechaNacimiento: string | null = null;
  genero: string | null = null;
  celular = '';
  direccion = '';
  honeypot = '';
  turnstileToken = '';
  generos = ['masculino', 'femenino'];
  expedidos = ['LP', 'CB', 'SC', 'CH', 'OR', 'PT', 'TJ', 'BN', 'PD'];

  selectedModalidad = signal<number | null>(null);
  selectedDescuento = signal<number | null>(null);
  selectedCarrera = signal<number | null>(null);
  numeroRegistro = signal('');
  requisitosModalidad = signal<RequisitoResumen[]>([]);

  descuentosDisponibles = computed(() => {
    const modId = this.selectedModalidad();
    if (!modId) return [];
    return this.tiposDescuento().filter(d =>
      d.modalidades.some(m => m.id_modalidad_academica === modId)
    );
  });

  modalidadSeleccionada = computed(() => {
    const modId = this.selectedModalidad();
    return this.modalidades().find(m => m.id_modalidad_academica === modId) ?? null;
  });

  esEducacionContinua = computed(() =>
    this.modalidadSeleccionada()?.nombre_modalidad.trim().toLowerCase() === 'educación continua'
  );

  expandedDocId = signal<number | null>(null);
  uploadFile = signal<File | null>(null);
  uploadFileName = signal('');
  uploadFileSize = signal('');
  subiendoDoc = signal(false);

  documentosProgreso = computed(() => {
    const sol = this.postulacion();
    if (!sol || !sol.documentos) return { subidos: 0, total: 0, pct: 0 };
    const subidos = sol.documentos.filter(d => !!d.url_documento).length;
    const total = sol.documentos.length;
    return { subidos, total, pct: total > 0 ? Math.round((subidos / total) * 100) : 0 };
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.snackBar.open('Edición no válida', 'Cerrar', { duration: 3000 });
      this.router.navigate(['/']);
      return;
    }
    this.idEdicion = id;
    this._cargarCarreras();
    this._cargarDatos(id);
  }

  private _cargarCarreras(): void {
    this.carreraService.getAll(true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (carreras) => this.carreras.set(carreras),
      error: () => this.carreras.set([]),
    });
  }

  private _cargarDatos(idEdicion: number): void {
    // 2 llamadas cuentan para el contador (modalidad + descuento) — si la
    // edición falla, igual hay que completar las 2 para no dejar el spinner
    // pegado (gotcha documentado: todo subscribe en un contador de
    // onComplete necesita su error con el mismo onComplete()).
    const total = 2;
    let completados = 0;
    const onComplete = () => { if (++completados >= total) this._detectarPostulacionPrevia(); };

    this.edicionService.getById(idEdicion).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ed) => {
        this.edicion.set(ed);
        const idTipoPrograma = ed.programa_version.programa.id_tipo_programa;
        this.modalidadService.getAll(idTipoPrograma).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (mods) => this.modalidades.set(mods.filter(m => m.estado === 'activo')),
          error: onComplete,
          complete: onComplete,
        });
        this.descuentoService.getAll(idTipoPrograma).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (desc) => this.tiposDescuento.set(desc.filter(d => d.estado === 'activo')),
          error: onComplete,
          complete: onComplete,
        });
      },
      error: () => {
        this.snackBar.open('No se pudo cargar el programa', 'Cerrar', { duration: 4000 });
        onComplete(); onComplete();
      },
    });
  }

  private _detectarPostulacionPrevia(): void {
    // Si ya había empezado esta postulación en esta pestaña (recargó la
    // página a mitad de subir documentos), retoma donde quedó — no hay
    // sesión que lo recuerde por su cuenta.
    const previa = this.postulacionService.recuperarToken(this.idEdicion);
    if (previa) {
      this.token = previa.token;
    }
    this.cargando.set(false);
  }

  avANextStep(): void {
    this.currentStep.update(s => s + 1);
  }

  soloNumeros(event: KeyboardEvent) {
    const char = event.key;
    if (char.length === 1 && !/^[0-9]$/.test(char)) {
      event.preventDefault();
    }
  }

  onModalidadChange(idModalidad: number | null): void {
    this.selectedModalidad.set(idModalidad);
    if (!idModalidad) {
      this.requisitosModalidad.set([]);
      return;
    }
    const mod = this.modalidades().find(m => m.id_modalidad_academica === idModalidad);
    this.requisitosModalidad.set(mod?.requisitos ?? []);

    if (!this.esEducacionContinua()) {
      this.selectedCarrera.set(null);
    }
    const descActual = this.selectedDescuento();
    if (descActual) {
      const disponible = this.descuentosDisponibles().some(d => d.id_tipo_descuento === descActual);
      if (!disponible) this.selectedDescuento.set(null);
    }
  }

  onDescuentoChange(idDescuento: number | null): void {
    this.selectedDescuento.set(idDescuento);
  }

  requisitosDescuento(): RequisitoResumen[] {
    const id = this.selectedDescuento();
    if (!id) return [];
    const desc = this.descuentosDisponibles().find(d => d.id_tipo_descuento === id);
    return desc?.requisitos ?? [];
  }

  onTurnstileToken(token: string): void {
    this.turnstileToken = token;
  }

  private _validarDatosPersonales(): boolean {
    if (!this.nombre.trim() || !this.apellido.trim()) {
      this.snackBar.open('Completá nombre y apellido', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!this.ci.trim() && !this.pasaporte.trim()) {
      this.snackBar.open('Debés proporcionar al menos CI o pasaporte', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!this.genero) {
      this.snackBar.open('Seleccioná un género', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
      this.snackBar.open('Ingresá un correo electrónico válido', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (!this.celular.trim() || !/^\d{6,12}$/.test(this.celular.replace(/\s/g, ''))) {
      this.snackBar.open('Ingresá un celular válido (6 a 12 dígitos)', 'Cerrar', { duration: 3000 });
      return false;
    }
    if (this.fechaNacimiento) {
      const nacimiento = new Date(this.fechaNacimiento + 'T12:00:00');
      if (!cumpleEdadMinima(nacimiento, MIN_EDAD_ANIOS)) {
        this.snackBar.open(`Revisá la fecha de nacimiento (mínimo ${MIN_EDAD_ANIOS} años)`, 'Cerrar', { duration: 3000 });
        return false;
      }
    }
    return true;
  }

  postular(): void {
    this.formTocado.set(true);

    if (!this._validarDatosPersonales()) return;

    const idModalidad = this.selectedModalidad();
    if (!idModalidad) {
      this.snackBar.open('Seleccioná una modalidad académica', 'Cerrar', { duration: 3000 });
      return;
    }
    if (this.esEducacionContinua() && !this.selectedCarrera()) {
      this.snackBar.open('Seleccioná tu carrera de origen', 'Cerrar', { duration: 3000 });
      return;
    }
    if (this.esEducacionContinua() && !this.numeroRegistro().trim()) {
      this.snackBar.open('Ingresá tu número de registro', 'Cerrar', { duration: 3000 });
      return;
    }

    this.guardando.set(true);
    this.postulacionService.crear({
      email: this.email.trim().toLowerCase(),
      ci: this.ci.trim() || null,
      pasaporte: this.pasaporte.trim() || null,
      nombre: this.nombre.trim(),
      apellido: this.apellido.trim(),
      numero_registro: this.numeroRegistro().trim() || null,
      expedido: this.expedido || null,
      fecha_nacimiento: this.fechaNacimiento,
      genero: this.genero,
      celular: this.celular.trim(),
      direccion: this.direccion.trim() || null,
      honeypot: this.honeypot,
      turnstile_token: this.turnstileToken || null,
      id_programa_version_edicion: this.idEdicion,
      id_modalidad_academica: idModalidad,
      id_carrera: this.esEducacionContinua() ? this.selectedCarrera() : null,
      id_tipo_descuento: this.selectedDescuento(),
      motivo: null,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resp) => {
        this.guardando.set(false);
        this.postulacion.set(resp);
        this.token = resp.token;
        this.postulacionService.guardarToken(this.idEdicion, resp.id_solicitud, resp.token);
        this.currentStep.set(3);
      },
      error: (err) => {
        this.guardando.set(false);
        const detail = err.error?.detail;
        const msg = typeof detail === 'object' ? detail?.mensaje : detail;
        this.snackBar.open(msg || 'Error al enviar la postulación', 'Cerrar', { duration: 5000 });
      },
    });
  }

  toggleDocExpand(docId: number): void {
    this.expandedDocId.update(v => v === docId ? null : docId);
    this.limpiarUpload();
  }

  onDocUploadFileSelected(file: File): void {
    if (file.size > 10 * 1024 * 1024) {
      this.snackBar.open('El archivo no puede superar 10 MB', 'Cerrar', { duration: 3000 });
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      this.snackBar.open('Formato no permitido', 'Cerrar', { duration: 3000 });
      return;
    }
    this.uploadFile.set(file);
    this.uploadFileName.set(file.name);
    this.uploadFileSize.set(this._formatSize(file.size));
  }

  limpiarUpload(): void {
    this.uploadFile.set(null);
    this.uploadFileName.set('');
    this.uploadFileSize.set('');
    this.subiendoDoc.set(false);
  }

  confirmarSubida(): void {
    const file = this.uploadFile();
    const docId = this.expandedDocId();
    const sol = this.postulacion();
    if (!file || !docId || !sol) return;

    this.subiendoDoc.set(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      this.postulacionService.subirDocumento(sol.id_solicitud, docId, this.token, base64)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (updated) => {
            this.subiendoDoc.set(false);
            this.postulacion.set(updated);
            this.expandedDocId.set(null);
            this.limpiarUpload();
            this.snackBar.open('Documento subido correctamente', 'Cerrar', { duration: 2000 });
            const pct = this.documentosProgreso();
            if (pct.subidos === pct.total) {
              this.postulacionService.limpiarToken(this.idEdicion);
              this.snackBar.open('¡Todos los documentos subidos!', 'Cerrar', { duration: 3000 });
              this.currentStep.set(4);
            }
          },
          error: (err) => {
            this.subiendoDoc.set(false);
            this.snackBar.open(err.error?.detail || 'Error al subir documento', 'Cerrar', { duration: 4000 });
          },
        });
    };
    reader.onerror = () => {
      this.subiendoDoc.set(false);
      this.snackBar.open('Error al leer el archivo', 'Cerrar', { duration: 4000 });
    };
    reader.readAsDataURL(file);
  }

  private _formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  getBannerColor(edicion: ProgramaVersionEdicion): string {
    switch (edicion.estado) {
      case 'en_curso': return 'linear-gradient(135deg, #0d9488, #0f766e)';
      case 'programado': return 'linear-gradient(135deg, #1e3a8a, #1e40af)';
      case 'reprogramado': return 'linear-gradient(135deg, #ca8a04, #a16207)';
      case 'finalizado': return 'linear-gradient(135deg, #64748b, #475569)';
      default: return 'linear-gradient(135deg, #1e3a8a, #7c3aed)';
    }
  }

  convertirFecha(fecha: string | null): string {
    if (!fecha) return '—';
    const d = new Date(fecha + 'T12:00:00');
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
}
