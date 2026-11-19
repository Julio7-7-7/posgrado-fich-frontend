import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { DetalleService } from '../../services/detalle.service';
import { HorarioService } from '../../../horario/services/horario.service';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { DetalleProgramaModulo } from '../../models/detalle.model';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { Horario } from '../../../horario/models/horario.model';
import { ReordenarModulosDialogComponent, ReordenarModulosData } from '../../components/reordenar-modulos-dialog/reordenar-modulos-dialog';
import { CuadroHorarioDialogComponent, CuadroHorarioData } from '../../../../shared/components/cuadro-horario-dialog/cuadro-horario-dialog';
import { AuthService } from '../../../../core/services/auth.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { nombreCompleto } from '../../../../core/utils/nombre-utils';

@Component({
  selector: 'app-detalle-list',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule, MatButtonModule, MatIconModule, MatTooltipModule,
    MatProgressSpinnerModule, MatSnackBarModule,
    MatDividerModule, MatDialogModule,
  ],
  templateUrl: './detalle-list.html',
  styleUrl: './detalle-list.css',
})
export class DetalleListComponent implements OnInit {
  private detalleService = inject(DetalleService);
  private horarioService = inject(HorarioService);
  private edicionService = inject(EdicionService);
  private snackbar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private auth = inject(AuthService);
  private navBack = inject(NavigationBackService);
  private location = inject(Location);

  nombreCompleto = nombreCompleto;

  puedeVerNotas = computed(() => this.auth.hasPermiso('notas.ver'));
  canEditar = computed(() => this.auth.hasPermiso('programacion_modulo.editar'));
  puedeVerContrataciones = computed(() => this.auth.hasPermiso('contrataciones.ver'));

  idEdicion = signal<number>(0);
  detalles = signal<DetalleProgramaModulo[]>([]);
  currentIndex = signal(0);
  isLoading = signal(true);
  error = signal<string | null>(null);

  horarios = signal<Record<number, Horario[]>>({});
  edicionPrecio = signal<number | null>(null);
  edicionData = signal<ProgramaVersionEdicion | null>(null);

  precioModulo = computed(() => {
    const precio = this.edicionPrecio();
    const n = this.detalles().length;
    return precio && n ? Math.round(precio / n) : null;
  });

  reglasVigentes = computed(() => {
    const ed = this.edicionData();
    if (!ed) return null;
    if (!ed.disposicion_horas && !ed.plazo_calificacion && !ed.escala_calificacion) return null;
    return {
      horasPorCredito: ed.disposicion_horas?.horas_totales_por_credito ?? null,
      diasPlazoNotas: ed.plazo_calificacion?.dias_habiles_plazo ?? null,
      escalaDesde: ed.escala_calificacion?.vigencia_inicio
        ? new Date(ed.escala_calificacion.vigencia_inicio).toLocaleDateString('es-BO')
        : null,
    };
  });

  contexto = computed(() => {
    const d = this.detalles();
    if (d.length === 0) return null;
    const primero = d[0];
    return {
      programa: primero.programa_nombre,
      version: primero.programa_version_numero,
      edicion: primero.edicion,
    };
  });

  ngOnInit(): void {
    const match = this.router.url.match(/\/ediciones\/(\d+)\/modulos/);
    if (!match) {
      this.error.set('Edición no especificada');
      this.isLoading.set(false);
      return;
    }
    this.idEdicion.set(+match[1]);
    this.cargarDetalles();
    this.edicionService.getById(this.idEdicion()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ed) => { this.edicionPrecio.set(ed.precio ?? null); this.edicionData.set(ed); },
      error: () => { this.edicionPrecio.set(null); this.edicionData.set(null); },
    });
  }

  cargarDetalles() {
    this.isLoading.set(true);
    this.error.set(null);
    this.detalleService.getAll(this.idEdicion()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => {
        const ordenados = data.sort((a, b) => a.orden - b.orden);
        this.detalles.set(ordenados);
        this.isLoading.set(false);

        const destacarId = Number(this.route.snapshot.queryParamMap.get('destacar'));
        if (destacarId) {
          const idx = ordenados.findIndex(d => d.id_detalle_programa_modulo === destacarId);
          this.currentIndex.set(idx >= 0 ? idx : 0);
        } else {
          this.currentIndex.set(0);
        }

        this.cargarTodosHorarios();
        setTimeout(() => this.ajustarAltura(), 150);
      },
      error: () => {
        this.error.set('No se pudieron cargar los módulos de la edición.');
        this.isLoading.set(false);
        this.snackbar.open('Error al sincronizar datos', 'Cerrar', { duration: 4000 });
      },
    });
  }

  anterior() {
    if (this.currentIndex() > 0) {
      this.currentIndex.update(i => i - 1);
      setTimeout(() => this.ajustarAltura());
    }
  }

  siguiente() {
    if (this.currentIndex() < this.detalles().length - 1) {
      this.currentIndex.update(i => i + 1);
      setTimeout(() => this.ajustarAltura());
    }
  }

  irA(index: number) {
    if (index >= 0 && index < this.detalles().length && index !== this.currentIndex()) {
      this.currentIndex.set(index);
      setTimeout(() => this.ajustarAltura());
    }
  }

  private ajustarAltura() {
    const activeCard = document.querySelector<HTMLElement>('.modulo-card.active');
    const stage = document.querySelector<HTMLElement>('.carousel-stage');
    if (activeCard && stage) {
      stage.style.minHeight = activeCard.offsetHeight + 'px';
    }
  }

  verContratacion(detalle: DetalleProgramaModulo): void {
    if (!detalle.contratacion) return;
    const base = this.router.url.replace(/\/modulos.*/, '/modulos');
    const returnUrl = `${base}?destacar=${detalle.id_detalle_programa_modulo}`;
    this.navBack.setReturn(returnUrl);
    // Reemplaza la URL actual en el historial del navegador (no solo el
    // returnUrl en memoria de NavigationBackService) para que el botón
    // "atrás" nativo del navegador también vuelva al módulo correcto — ver
    // el comentario de abrirGestionar() más abajo.
    this.location.replaceState(returnUrl);
    this.router.navigate(['/contrataciones', detalle.contratacion.id_contratacion]);
  }

  abrirGestionar(detalle: DetalleProgramaModulo) {
    // Sin esto, "Guardar cambios" en /gestionar usaba el returnUrl que haya
    // quedado pegado de una visita anterior y no relacionada a otra pantalla
    // (NavigationBackService tiene un solo slot global) — volvía, por
    // ejemplo, a /programas/1 en vez de acá, al carrusel de módulos. El
    // ?destacar= hace que, al volver, el carrusel reabra en la tarjeta del
    // módulo que se estaba editando — no siempre en la primera.
    const base = this.router.url.replace(/\/modulos.*/, '/modulos');
    const returnUrl = `${base}?destacar=${detalle.id_detalle_programa_modulo}`;
    this.navBack.setReturn(returnUrl);
    // navBack solo cubre el botón "Volver" propio de /gestionar — el botón
    // atrás NATIVO del navegador no lo consulta, recorre el historial real,
    // que hasta acá solo tenía la URL sin ?destacar=. replaceState corrige
    // la entrada actual del historial (sin disparar una navegación de
    // Angular) para que ambos caminos de vuelta lleven al mismo módulo.
    this.location.replaceState(returnUrl);
    this.router.navigate([`${base}/gestionar/${detalle.id_detalle_programa_modulo}`]);
  }

  abrirReordenar() {
    const dialogRef = this.dialog.open(ReordenarModulosDialogComponent, {
      width: '820px',
      maxWidth: '95vw',
      data: {
        idEdicion: this.idEdicion(),
        modulos: this.detalles(),
      } satisfies ReordenarModulosData,
    });
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result: boolean | undefined) => {
      if (result) {
        this.cargarDetalles();
      }
    });
  }

  verHistorial(detalle: DetalleProgramaModulo) {
    const base = this.router.url.replace(/\/modulos.*/, '/modulos');
    this.router.navigate([`${base}/historial/${detalle.id_detalle_programa_modulo}`]);
  }

  verCuadroHorario(detalle: DetalleProgramaModulo) {
    this.horarioService.getAll(detalle.id_detalle_programa_modulo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(horarios => {
        this.dialog.open(CuadroHorarioDialogComponent, {
          width: '720px',
          maxHeight: '90vh',
          data: {
            fecha_inicio: detalle.fecha_inicio,
            fecha_fin: detalle.fecha_fin,
            horarios: horarios.filter(h => h.estado === 'activo'),
            moduloNombre: detalle.modulo.nombre_modulo,
            moduloSigla: detalle.modulo.sigla,
          } satisfies CuadroHorarioData,
        });
      });
  }

  abrirListaModulo(detalle: DetalleProgramaModulo): void {
    this.navBack.setReturn(this.router.url);
    const base = this.router.url.replace(/\/modulos.*/, '/modulos');
    this.router.navigate([`${base}/lista-programacion/${detalle.id_detalle_programa_modulo}`]);
  }

  private cargarTodosHorarios() {
    const ids = this.detalles().map(d => d.id_detalle_programa_modulo);
    if (ids.length === 0) return;
    forkJoin(
      ids.map(id =>
        this.horarioService.getAll(id).pipe(takeUntilDestroyed(this.destroyRef))
      )
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (results) => {
        this.horarios.update(current => {
          const next = { ...current };
          for (let i = 0; i < ids.length; i++) {
            next[ids[i]] = results[i];
          }
          return next;
        });
        setTimeout(() => this.ajustarAltura(), 100);
      },
      error: () => console.error('Error al cargar horarios'),
    });
  }

  private readonly ORDEN_DIAS: Record<string, number> = {
    lunes: 1, martes: 2, miercoles: 3, jueves: 4,
    viernes: 5, sabado: 6, domingo: 7,
  };

  horariosDe(detalle: DetalleProgramaModulo): Horario[] {
    const lista = this.horarios()[detalle.id_detalle_programa_modulo] || [];
    return [...lista]
      .filter(h => h.estado === 'activo')
      .sort((a, b) => (this.ORDEN_DIAS[a.dia] ?? 99) - (this.ORDEN_DIAS[b.dia] ?? 99));
  }

  diaLabel(dia: string): string {
    const map: Record<string, string> = {
      lunes: 'Lun', martes: 'Mar', miercoles: 'Mié',
      jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb', domingo: 'Dom',
    };
    return map[dia] || dia;
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      programado: 'Programado', en_curso: 'En Curso',
      reprogramado: 'Reprogramado', finalizado: 'Finalizado',
    };
    return map[estado] || estado;
  }

  contratacionEstadoLabel(estado: string): string {
    const map: Record<string, string> = {
      pendiente: 'Pendiente', en_curso: 'En Proceso',
      formalizado: 'Formalizado', truncado: 'Truncado',
    };
    return map[estado] || estado;
  }

  volverAEdiciones(): void {
    const m = this.router.url.match(/\/programas\/(\d+)\/versiones(?:\/(\d+))?(?:\/ediciones)?/);
    const fallback: unknown[] = m
      ? ['/programas', +m[1], 'versiones', ...(m[2] ? [+m[2]] : []), 'ediciones']
      : ['/programas'];
    this.navBack.retornar(fallback);
  }

  verNotas(): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/notas', this.idEdicion()]);
  }

  verNotasModulo(detalle: DetalleProgramaModulo): void {
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/notas', this.idEdicion()], {
      queryParams: { modulo: detalle.id_detalle_programa_modulo },
    });
  }

  puedeVerAlumnos(): boolean {
    return this.auth.hasPermiso('alumnos.ver');
  }

  puedeVerPagos(): boolean {
    return this.auth.hasPermiso('pagos.ver');
  }

  puedeVerDocumentacion(): boolean {
    return this.auth.hasPermiso('documentos.revisar');
  }

  irAInscripciones(): void {
    this.router.navigate(['/inscripciones', this.idEdicion()]);
  }

  irADocumentacion(): void {
    this.router.navigate(['/documentacion', this.idEdicion()]);
  }

  irAPagos(): void {
    this.router.navigate(['/pagos', this.idEdicion()]);
  }

  verCuadroHorarioEdicion(): void {
    const base = this.router.url.replace(/\/modulos.*/, '/modulos');
    this.navBack.setReturn(base);
    this.location.replaceState(base);
    this.router.navigate([`${base}/horario`]);
  }
}
