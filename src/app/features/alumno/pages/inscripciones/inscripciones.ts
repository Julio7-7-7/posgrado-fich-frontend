import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DetalleProgramaAlumnoService } from '../../services/detalle-programa-alumno.service';
import { DetalleProgramaAlumno, EstadoDetalleAlumno } from '../../models/detalle-programa-alumno.model';
import { SolicitudConDetalle } from '../../models/solicitud-incorporacion.model';

@Component({
  selector: 'app-inscripciones',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule, MatButtonModule, MatIconModule, MatChipsModule,
    MatDividerModule, MatProgressSpinnerModule, MatSnackBarModule,
  ],
  templateUrl: './inscripciones.html',
  styleUrl: './inscripciones.css',
})
export class InscripcionesComponent implements OnInit {
  private detalleService = inject(DetalleProgramaAlumnoService);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);

  inscripciones = signal<DetalleProgramaAlumno[]>([]);
  solicitudes = signal<SolicitudConDetalle[]>([]);
  cargando = signal(true);

  // Solicitudes de incorporación en curso (borrador/pendiente) que todavía no
  // tienen una inscripción real (se crea recién al aprobar, ver SolicitudResponse
  // en el backend) — sin esto, el alumno no ve rastro de lo que pidió hasta que
  // el admin lo aprueba. Las de id_detalle_origen (reincorporación/migración) ya
  // tienen su propia fila visible en `inscripciones` aunque diga "Retirado".
  solicitudesPendientes = computed(() =>
    this.solicitudes().filter(s =>
      ['borrador', 'pendiente'].includes(s.estado) && !s.id_detalle_origen
    )
  );

  ngOnInit(): void {
    this.cargarInscripciones();
  }

  private cargarInscripciones(): void {
    this.cargando.set(true);
    let completadas = 0;
    const total = 2;
    const onComplete = () => {
      if (++completadas >= total) this.cargando.set(false);
    };

    this.detalleService.getMisInscripciones().subscribe({
      next: (data) => { this.inscripciones.set(data); onComplete(); },
      error: () => { this.cargando.set(false); this.snackBar.open('Error al cargar inscripciones', 'Cerrar', { duration: 4000 }); },
    });

    this.detalleService.getMisSolicitudes().subscribe({
      next: (data) => { this.solicitudes.set(data); onComplete(); },
      error: onComplete,
    });
  }

  verDetalle(ins: DetalleProgramaAlumno): void {
    if (ins.es_incorporacion && ins.estado === 'postulante') {
      const sol = this.solicitudes().find(s => s.incorporacion?.id_programa_version_edicion === ins.id_programa_version_edicion);
      const allUploaded = sol && sol.documentos && sol.documentos.length > 0 && sol.documentos.every(d => !!d.url_documento);
      if (!allUploaded) {
        this.router.navigate(['/alumnos', 'inscribir', ins.id_programa_version_edicion]);
        return;
      }
    }
    this.router.navigate(['/alumnos/inscripciones', ins.id_detalle_programa_alumno]);
  }

  estadoColor(estado: EstadoDetalleAlumno): string {
    const colors: Record<string, string> = {
      postulante: '#f59e0b',
      observado: '#f97316',
      inscrito: '#3b82f6',
      incorporado: '#0369a1',
      finalizado: '#6b7280',
      graduado: '#8b5cf6',
      retirado: '#ef4444',
    };
    return colors[estado] || '#6b7280';
  }

  estadoLabel(estado: EstadoDetalleAlumno): string {
    const labels: Record<string, string> = {
      postulante: 'Postulante',
      observado: 'Observado',
      inscrito: 'Inscrito',
      incorporado: 'Incorporado',
      finalizado: 'Finalizado',
      graduado: 'Graduado',
      retirado: 'Retirado',
    };
    return labels[estado] || estado;
  }

  convertirFecha(fecha: string | null): string {
    if (!fecha) return '—';
    const d = new Date(fecha + 'T12:00:00');
    return d.toLocaleDateString('es-BO', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  docsProgreso(ins: DetalleProgramaAlumno): string {
    if (!ins.control_documentacion || ins.control_documentacion.length === 0) return '';
    const total = ins.control_documentacion.length;
    const aceptados = ins.control_documentacion.filter(c => c.estado === 'aceptado').length;
    return `${aceptados}/${total}`;
  }

  docsPct(ins: DetalleProgramaAlumno): number {
    if (!ins.control_documentacion || ins.control_documentacion.length === 0) return 0;
    const total = ins.control_documentacion.length;
    const aceptados = ins.control_documentacion.filter(c => c.estado === 'aceptado').length;
    return Math.round((aceptados / total) * 100);
  }

  verSolicitud(sol: SolicitudConDetalle): void {
    if (sol.incorporacion) {
      this.router.navigate(['/alumnos', 'inscribir', sol.incorporacion.id_programa_version_edicion]);
    }
  }

  estadoSolicitudLabel(sol: SolicitudConDetalle): string {
    return sol.estado === 'pendiente' ? 'Pendiente de revisión' : 'Faltan documentos';
  }

  solicitudTipoLabel(sol: SolicitudConDetalle): string {
    const labels: Record<string, string> = {
      incorporacion: 'Incorporación',
      reincorporacion: 'Reincorporación',
      migracion: 'Migración',
    };
    return labels[sol.tipo_codigo] || sol.tipo_codigo;
  }

  solicitudDocsProgreso(sol: SolicitudConDetalle): string {
    if (!sol.documentos || sol.documentos.length === 0) return '';
    const total = sol.documentos.length;
    const subidos = sol.documentos.filter(d => !!d.url_documento).length;
    return `${subidos}/${total}`;
  }
}
