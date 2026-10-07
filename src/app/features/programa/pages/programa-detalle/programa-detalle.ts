import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSlideToggleModule, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { forkJoin, map, Observable } from 'rxjs';

import { ProgramaService } from '../../services/programa.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { Programa } from '../../models/programa.model';
import { ProgramaFormComponent } from '../programa-form/programa-form';
import { ProgramaVersionService } from '../../../programa-version/services/programa-version.service';
import { ProgramaVersion } from '../../../programa-version/models/programa-version.model';
import { ProgramaVersionFormComponent } from '../../../programa-version/pages/programa-version-form/programa-version-form';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { ConfirmDialogComponent } from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { AuthService } from '../../../../core/services/auth.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { mediaUrl } from '../../../../core/services/media.service';
import { fotoVersion as fotoVersionUtil } from '../../../../core/utils/foto-utils';

const VERSIONES_POR_PAGINA = 100;

@Component({
  selector: 'app-programa-detalle',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule,
    MatSlideToggleModule,
  ],
  templateUrl: './programa-detalle.html',
  styleUrl: './programa-detalle.css',
})
export class ProgramaDetalleComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private theme = inject(ThemeService);
  private navBack = inject(NavigationBackService);
  private programaService = inject(ProgramaService);
  private versionService = inject(ProgramaVersionService);
  private edicionService = inject(EdicionService);
  private auth = inject(AuthService);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private destroyRef = inject(DestroyRef);

  get canCrear(): boolean {
    return this.auth.hasPermiso('programas.crear');
  }

  get canEditar(): boolean {
    return this.auth.hasPermiso('programas.editar');
  }

  get canEditarVersion(): boolean {
    return this.auth.hasPermiso('versiones.editar');
  }

  get canCrearVersion(): boolean {
    return this.auth.hasPermiso('versiones.crear');
  }

  get canCrearEdicion(): boolean {
    return this.auth.hasPermiso('ediciones.crear');
  }

  get canCargarHistorico(): boolean {
    return this.auth.hasPermiso('carga_historica');
  }

  programa = signal<Programa | null>(null);
  versiones = signal<ProgramaVersion[]>([]);
  edicionesMap = signal<Record<number, ProgramaVersionEdicion[]>>({});
  isLoading = signal(true);
  error = signal<string | null>(null);

  // Desplegables de versión: abiertas por defecto al cargar, el usuario las
  // puede ocultar individualmente (no se persiste entre cargas a propósito).
  openVersions = signal<Set<number>>(new Set());

  totalEdiciones = computed(() =>
    this.versiones().reduce((acc, v) => acc + (v.ediciones_count ?? 0), 0),
  );

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.router.navigate(['/programas']);
      return;
    }
    this.cargarPrograma(id);
  }

  private cargarPrograma(programaId: number): void {
    this.programaService.getById(programaId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: programa => {
        this.programa.set(programa);
        this.cargarVersiones(programaId);
      },
      error: () => {
        this.isLoading.set(false);
        this.error.set('No se encontró el programa solicitado.');
      },
    });
  }

  private cargarVersiones(programaId: number): void {
    this.versionService.getPaginadas(programaId, 1, VERSIONES_POR_PAGINA)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.versiones.set(res.items);
          this.openVersions.set(new Set(res.items.map(v => v.id_programa_version)));
          this.cargarEdiciones(res.items);
        },
        error: () => {
          this.isLoading.set(false);
          this.error.set('No se pudieron cargar las versiones del programa.');
          this.snackbar.open('Error al cargar versiones', 'Cerrar', { duration: 4000 });
        },
      });
  }

  private cargarEdiciones(versiones: ProgramaVersion[]): void {
    const edicionesDe = (versionId: number): Observable<[number, ProgramaVersionEdicion[]]> =>
      this.edicionService.getAll(versionId).pipe(
        map(ediciones => [versionId, ediciones] as [number, ProgramaVersionEdicion[]]),
      );

    if (versiones.length === 0) {
      this.isLoading.set(false);
      return;
    }

    forkJoin(versiones.map(v => edicionesDe(v.id_programa_version)))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: resultados => {
          const map: Record<number, ProgramaVersionEdicion[]> = {};
          for (const [versionId, ediciones] of resultados) {
            map[versionId] = [...ediciones].sort((a, b) => a.edicion - b.edicion);
          }
          this.edicionesMap.set(map);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
          this.snackbar.open('Error al cargar ediciones', 'Cerrar', { duration: 4000 });
        },
      });
  }

  private recargar(): void {
    const programa = this.programa();
    if (programa) this.cargarVersiones(programa.id_programa);
  }

  volver(): void {
    this.navBack.retornar('/programas');
  }

  edicionesDe(versionId: number): ProgramaVersionEdicion[] {
    return this.edicionesMap()[versionId] ?? [];
  }

  isVersionOpen(id: number): boolean {
    return this.openVersions().has(id);
  }

  toggleVersion(id: number): void {
    const next = new Set(this.openVersions());
    if (next.has(id)) next.delete(id); else next.add(id);
    this.openVersions.set(next);
  }

  fotoVersion(version: ProgramaVersion): string | null {
    return fotoVersionUtil(version);
  }

  abrirFormulario(programa?: Programa): void {
    const ref = this.dialog.open(ProgramaFormComponent, {
      width: '640px',
      data: programa ?? null,
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.cargarPrograma(Number(this.route.snapshot.paramMap.get('id')));
    });
  }

  getFotoUrl(foto: string | null): string {
    return mediaUrl(foto);
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }

  nuevaVersion(): void {
    const programa = this.programa();
    if (!programa) return;
    const ref = this.dialog.open(ProgramaVersionFormComponent, {
      width: '640px',
      data: { id_programa: programa.id_programa, version: null },
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.recargar();
    });
  }

  editarVersion(version: ProgramaVersion): void {
    const programa = this.programa();
    if (!programa) return;
    const ref = this.dialog.open(ProgramaVersionFormComponent, {
      width: '640px',
      data: { id_programa: programa.id_programa, version },
    });
    ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(result => {
      if (result) this.recargar();
    });
  }

  toggleEstadoVersion(event: MatSlideToggleChange, version: ProgramaVersion): void {
    const esActivoOriginal = version.estado === 'activo';
    const nuevoEstado: 'activo' | 'inactivo' = esActivoOriginal ? 'inactivo' : 'activo';
    const accion = esActivoOriginal ? 'desactivar' : 'activar';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '420px',
      data: {
        titulo: 'Confirmar Cambio de Estado',
        mensaje: `¿Está seguro de que desea ${accion} la V${version.version} del programa?`,
      },
    });

    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((confirmado: boolean) => {
      if (!confirmado) {
        event.source.checked = esActivoOriginal;
        return;
      }
      this.versionService.update(version.id_programa_version, { estado: nuevoEstado })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.recargar();
            this.snackbar.open(
              `V${version.version} ${esActivoOriginal ? 'desactivada' : 'activada'} con éxito`,
              'OK',
              { duration: 3000 },
            );
          },
          error: () => {
            event.source.checked = esActivoOriginal;
            this.snackbar.open('Error al actualizar el estado de la versión', 'Cerrar', { duration: 4000 });
          },
        });
    });
  }

  toggleEstado(): void {
    const programa = this.programa();
    if (!programa) return;
    const esActivoOriginal = programa.estado === 'activo';
    const nuevoEstado: 'activo' | 'inactivo' = esActivoOriginal ? 'inactivo' : 'activo';
    this.programaService.update(programa.id_programa, { estado: nuevoEstado })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: actualizado => {
          this.programa.set(actualizado);
          this.snackbar.open(
            esActivoOriginal ? 'Programa desactivado con éxito' : 'Programa activado con éxito',
            'OK',
            { duration: 3000 },
          );
        },
        error: () => {
          this.snackbar.open('Error al actualizar el estado del programa', 'Cerrar', { duration: 4000 });
        },
      });
  }

  irAModulos(versionId: number, edicionId: number): void {
    this.navBack.setReturn(this.router.url);
    const programaId = this.programa()?.id_programa;
    this.router.navigate(['/programas', programaId, 'versiones', versionId, 'ediciones', edicionId, 'modulos']);
  }

  irAModulosVersion(versionId: number): void {
    this.navBack.setReturn(this.router.url);
    const programaId = this.programa()?.id_programa;
    this.router.navigate(['/programas', programaId, 'versiones', versionId, 'modulos']);
  }

  editarEdicion(versionId: number, edicionId: number): void {
    const programaId = this.programa()?.id_programa;
    this.router.navigate(['/programas', programaId, 'versiones', versionId, 'ediciones', 'editar', edicionId]);
  }

  verPostulantes(versionId: number, edicionId: number): void {
    this.navBack.setReturn(this.router.url);
    const programaId = this.programa()?.id_programa;
    this.router.navigate(['/programas', programaId, 'versiones', versionId, 'ediciones', edicionId, 'postulantes']);
  }

  verHistorial(versionId: number, edicionId: number): void {
    this.navBack.setReturn(this.router.url);
    const programaId = this.programa()?.id_programa;
    this.router.navigate(['/programas', programaId, 'versiones', versionId, 'ediciones', edicionId, 'historial']);
  }

  cargarHistorico(versionId: number, edicionId: number): void {
    this.navBack.setReturn(this.router.url);
    const programaId = this.programa()?.id_programa;
    this.router.navigate(['/programas', programaId, 'versiones', versionId, 'ediciones', edicionId, 'carga']);
  }

  nuevaEdicion(versionId: number): void {
    const programaId = this.programa()?.id_programa;
    this.router.navigate(['/programas', programaId, 'versiones', versionId, 'ediciones', 'nuevo']);
  }

  estadoClass(estado: string): string {
    const map: Record<string, string> = {
      programado: 'programado',
      en_curso: 'en-curso',
      reprogramado: 'reprogramado',
      finalizado: 'finalizado',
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

  modalidadIcono(modalidad: string): string {
    const map: Record<string, string> = {
      presencial: 'groups',
      virtual: 'videocam',
      semipresencial: 'laptop',
    };
    return map[modalidad] || 'school';
  }

  modalidadLabel(modalidad: string): string {
    const map: Record<string, string> = {
      presencial: 'Presencial',
      virtual: 'Virtual',
      semipresencial: 'Semipresencial',
    };
    return map[modalidad] || modalidad;
  }

  edicionColor(edicion: ProgramaVersionEdicion): string {
    const dark = this.theme.isDark();
    const map: Record<string, Record<'light' | 'dark', string>> = {
      programado: { light: '#f59e0b', dark: '#fbbf24' },
      en_curso: { light: '#10b981', dark: '#34d399' },
      reprogramado: { light: '#6366f1', dark: '#a5b4fc' },
      finalizado: { light: '#64748b', dark: '#9fb0c9' },
    };
    const c = map[edicion.estado] ?? { light: '#64748b', dark: '#9fb0c9' };
    return c[dark ? 'dark' : 'light'];
  }
}