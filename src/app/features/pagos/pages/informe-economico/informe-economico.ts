import { Component, OnInit, signal, computed, inject, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ProgramaService } from '../../../programa/services/programa.service';
import { ProgramaVersionService } from '../../../programa-version/services/programa-version.service';
import { EdicionService } from '../../../edicion/services/edicion.service';
import { PagoService } from '../../services/pago.service';
import { Programa } from '../../../programa/models/programa.model';
import { ProgramaVersion } from '../../../programa-version/models/programa-version.model';
import { ProgramaVersionEdicion } from '../../../edicion/models/edicion.model';
import { PagosEdicionData } from '../../models/pago.model';
import { AuthService } from '../../../../core/services/auth.service';
import { NavigationBackService } from '../../../../core/navigation/navigation-back.service';
import { imprimirInformeEconomico } from '../../utils/informe-economico.util';

@Component({
  selector: 'app-informe-economico',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule, MatIconModule, MatTooltipModule,
    MatFormFieldModule, MatSelectModule, MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './informe-economico.html',
  styleUrl: './informe-economico.css',
})
export class InformeEconomicoComponent implements OnInit {
  private programaService = inject(ProgramaService);
  private versionService = inject(ProgramaVersionService);
  private edicionService = inject(EdicionService);
  private pagoService = inject(PagoService);
  private auth = inject(AuthService);
  private snackBar = inject(MatSnackBar);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private navBack = inject(NavigationBackService);

  programas = signal<Programa[]>([]);
  versiones = signal<ProgramaVersion[]>([]);
  ediciones = signal<ProgramaVersionEdicion[]>([]);

  selPrograma = signal<number | null>(null);
  selVersion = signal<number | null>(null);
  selEdicion = signal<number | null>(null);

  cargandoInicio = signal(true);
  cargandoDatos = signal(false);
  errorInicio = signal<string | null>(null);
  generando = signal(false);
  usuarioSesion = signal('');

  datosEdicion = signal<PagosEdicionData | null>(null);

  versionesDelPrograma = computed(() =>
    this.versiones().filter(v => v.id_programa === this.selPrograma()));

  edicionesDeVersion = computed(() =>
    this.ediciones().filter(e => e.id_programa_version === this.selVersion()));

  edicionSel = computed(() =>
    this.ediciones().find(e => e.id_programa_version_edicion === this.selEdicion()) ?? null);

  totales = computed(() => {
    const data = this.datosEdicion();
    if (!data) return null;
    const activos = data.alumnos.filter(a => a.estado !== 'retirado');
    let esperado = 0, pagado = 0;
    for (const a of activos) {
      esperado += a.total_esperado;
      pagado += a.total_pagado;
    }
    return { count: activos.length, esperado, pagado, deuda: Math.max(0, esperado - pagado) };
  });

  ngOnInit(): void {
    this.cargarUsuarioSesion();
    this.programaService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: p => { this.programas.set(p.filter(x => x.estado === 'activo')); this.cargarVersionesYEdiciones(); },
      error: () => { this.cargandoInicio.set(false); this.errorInicio.set('Error al cargar programas'); },
    });
  }

  private cargarUsuarioSesion(): void {
    this.auth.me().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (me) => {
        const nombre = me.profile?.nombre?.trim();
        if (nombre) this.usuarioSesion.set(nombre);
      },
    });
  }

  private cargarVersionesYEdiciones(): void {
    this.versionService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: vs => {
        this.versiones.set(vs);
        this.edicionService.getAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: eds => { this.ediciones.set(eds); this.cargandoInicio.set(false); },
          error: () => { this.cargandoInicio.set(false); this.errorInicio.set('Error al cargar ediciones'); },
        });
      },
      error: () => { this.cargandoInicio.set(false); this.errorInicio.set('Error al cargar versiones'); },
    });
  }

  onProgramaChange(): void {
    this.selVersion.set(null);
    this.selEdicion.set(null);
    this.datosEdicion.set(null);
  }

  onVersionChange(): void {
    this.selEdicion.set(null);
    this.datosEdicion.set(null);
  }

  onEdicionChange(id: number): void {
    this.selEdicion.set(id);
    this.datosEdicion.set(null);
    if (!id) return;
    this.cargandoDatos.set(true);
    this.pagoService.getPagosPorEdicion(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.datosEdicion.set(data);
        this.cargandoDatos.set(false);
      },
      error: () => {
        this.cargandoDatos.set(false);
        this.snackBar.open('Error al cargar los datos de pagos de la edición', 'Cerrar', { duration: 4000 });
      },
    });
  }

  generarInforme(): void {
    const data = this.datosEdicion();
    const ed = this.edicionSel();
    if (!data || !ed) return;
    this.generando.set(true);
    imprimirInformeEconomico(data, {
      idEdicion: ed.id_programa_version_edicion,
      usuarioSesion: this.usuarioSesion(),
      programa: ed.programa_version?.programa?.nombre_programa,
      version: ed.programa_version?.version,
      edicion: ed.edicion,
      anio: ed.anio,
      semestre: ed.semestre ?? undefined,
    });
    setTimeout(() => this.generando.set(false), 1200);
  }

  irAMatriz(): void {
    const id = this.selEdicion();
    if (!id) return;
    this.navBack.setReturn(this.router.url);
    this.router.navigate(['/pagos', id]);
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      programado: 'Programado',
      en_curso: 'En curso',
      reprogramado: 'Reprogramado',
      finalizado: 'Finalizado',
    };
    return map[estado] || estado;
  }

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
}
