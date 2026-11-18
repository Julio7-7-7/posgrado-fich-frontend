import { Component, OnInit, signal, computed, inject, DestroyRef, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { DocumentacionService } from '../../services/documentacion.service';
import { ProgramaVersionEdicionResponse, BusquedaPostulanteItem, RequisitoColumn } from '../../models/documentacion.model';
import { DocMatrizDialogComponent } from '../doc-matriz-dialog/doc-matriz-dialog';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { mediaUrl } from '../../../../core/services/media.service';
import { fotoEdicion } from '../../../../core/utils/foto-utils';
import { nombreCompleto, inicialesNombre } from '../../../../core/utils/nombre-utils';
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../../core/utils/identificador-utils';
import { DashboardService } from '../../../home/services/dashboard.service';

function esCarta(requisitoNombre: string): boolean {
  return requisitoNombre.toLowerCase().startsWith('carta de solicitud');
}

const ESTADO_LABELS: Record<string, string> = {
  postulante: 'Postulante',
  observado: 'Observado',
  inscrito: 'Inscrito',
  incorporado: 'Incorporado',
  finalizado: 'Finalizado',
  retirado: 'Retirado',
};

@Component({
  selector: 'app-documentacion',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule, MatButtonModule, MatProgressSpinnerModule, MatSnackBarModule,
    MatFormFieldModule, MatInputModule, MatTooltipModule, MatDialogModule,
  ],
  templateUrl: './documentacion.html',
  styleUrl: './documentacion.css',
})
export class DocumentacionComponent implements OnInit {
  private service = inject(DocumentacionService);
  private dashboardService = inject(DashboardService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private navBack = inject(NavigationBackService);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);
  @ViewChild('busquedaInput', { read: ElementRef }) private busquedaInput!: ElementRef<HTMLInputElement>;

  busqueda = signal('');
  resultados = signal<BusquedaPostulanteItem[]>([]);
  buscando = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  ediciones = signal<ProgramaVersionEdicionResponse[]>([]);
  isLoading = signal(true);
  verFinalizadas = signal(false);
  edicionesPendientesIds = signal<Set<number>>(new Set());

  edicionesActivas = computed(() =>
    this.ediciones().filter(e => e.estado !== 'finalizado' && !e.es_historico)
  );

  edicionesFinalizadas = computed(() =>
    this.ediciones().filter(e => e.estado === 'finalizado' || e.es_historico)
  );

  totalEnCurso = computed(() => this.ediciones().filter(e => e.estado === 'en_curso').length);

  ngOnInit(): void {
    const vieneDeAtencion = this.route.snapshot.queryParamMap.get('atencion') === '1';

    this.service.getEdiciones().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.ediciones.set(data);
        this.isLoading.set(false);
        if (vieneDeAtencion) this.cargarEdicionesPendientes();
      },
      error: () => {
        this.isLoading.set(false);
        this.snackbar.open('Error al cargar ediciones', 'Cerrar', { duration: 3000 });
      },
    });
  }

  private cargarEdicionesPendientes(): void {
    this.dashboardService.getDocumentacionPendienteEdiciones().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ids => {
        this.edicionesPendientesIds.set(new Set(ids));
        // Si alguna pendiente quedó en "Finalizadas / Históricas", desplegá esa sección sola.
        if (this.edicionesFinalizadas().some(e => this.edicionesPendientesIds().has(e.id_programa_version_edicion))) {
          this.verFinalizadas.set(true);
        }
      },
    });
  }

  programaNombre(ed: ProgramaVersionEdicionResponse): string {
    return ed.programa_version?.programa?.nombre_programa || `Programa #${ed.programa_version?.id_programa_version}`;
  }

  tipoPrograma(ed: ProgramaVersionEdicionResponse): string {
    return ed.programa_version?.programa?.tipo_programa?.nombre || '';
  }

  gestionLabel(ed: ProgramaVersionEdicionResponse): string {
    const parts: string[] = [];
    if (ed.edicion) parts.push(`Ed. ${ed.edicion}`);
    if (ed.anio) parts.push(`${ed.anio}`);
    return parts.join(' — ') || 'Sin gestión';
  }

  estadoClass(estado: string): string {
    const map: Record<string, string> = {
      programado: 'estado-programado',
      en_curso: 'estado-en_curso',
      reprogramado: 'estado-reprogramado',
      finalizado: 'estado-finalizado',
    };
    return map[estado] || '';
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      programado: 'Programado',
      en_curso: 'En Curso',
      reprogramado: 'Reprogramado',
      finalizado: 'Finalizado',
    };
    return map[estado] || estado;
  }

  irAMatriz(ed: ProgramaVersionEdicionResponse): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/documentacion', ed.id_programa_version_edicion]);
  }

  fotoEdicion = fotoEdicion;

  getFotoUrl(foto: string | null): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }

  onBusqueda(event: Event): void {
    const v = (event.target as HTMLInputElement).value;
    this.busqueda.set(v);
    if (v.trim().length < 2) {
      this.resultados.set([]);
      this.buscando.set(false);
      clearTimeout(this.timer);
      return;
    }
    this.buscando.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.ejecutarBusqueda(v.trim()), 400);
  }

  limpiarBusqueda(): void {
    clearTimeout(this.timer);
    this.busqueda.set('');
    this.resultados.set([]);
    this.buscando.set(false);
    this.busquedaInput?.nativeElement.focus();
  }

  private ejecutarBusqueda(q: string): void {
    this.service.buscarPostulantes(q).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: items => {
        this.resultados.set(items);
        this.buscando.set(false);
      },
      error: () => {
        this.buscando.set(false);
        this.snackbar.open('Error al buscar alumno', 'Cerrar', { duration: 3000 });
      },
    });
  }

  abrirDocBusqueda(r: BusquedaPostulanteItem): void {
    const requisitos: RequisitoColumn[] = r.control_documentacion
      .filter(d => d.requisito_nombre && !esCarta(d.requisito_nombre))
      .map(d => ({ id: d.id_requisito, nombre: d.requisito_nombre || `Requisito #${d.id_requisito}` }));

    const dialogRef = this.dialog.open(DocMatrizDialogComponent, {
      width: '780px',
      maxWidth: 'calc(100vw - 32px)',
      maxHeight: '85vh',
      data: { postulante: r, requisitos },
      panelClass: 'doc-matriz-dialog',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe(() => {
      const q = this.busqueda().trim();
      if (q.length >= 2) {
        this.buscando.set(true);
        this.ejecutarBusqueda(q);
      }
    });
  }

  nombreAlumno(r: BusquedaPostulanteItem): string {
    return r.alumno ? nombreCompleto(r.alumno) : 'Alumno sin datos';
  }

  identificadorAlumno(r: BusquedaPostulanteItem): string {
    return identificadorAlumno(r.alumno);
  }

  etiquetaIdentificadorAlumno(r: BusquedaPostulanteItem): string {
    return etiquetaIdentificadorAlumno(r.alumno);
  }

  iniciales(r: BusquedaPostulanteItem): string {
    return r.alumno ? inicialesNombre(r.alumno) : '—';
  }

  etiquetaEdicion(r: BusquedaPostulanteItem): string {
    const parts: string[] = [];
    if (r.edicion_numero) parts.push(`Ed. ${r.edicion_numero}`);
    if (r.edicion_semestre && r.edicion_anio) parts.push(`${r.edicion_semestre}-${r.edicion_anio}`);
    else if (r.edicion_anio) parts.push(`${r.edicion_anio}`);
    return parts.join(' · ');
  }

  estadoLabelAlumno(estado: string): string {
    return ESTADO_LABELS[estado] || estado;
  }
}
