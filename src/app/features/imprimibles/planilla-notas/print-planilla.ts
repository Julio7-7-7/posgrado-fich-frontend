import { Component, input } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { EdicionContextoComponent } from '../../../shared/components/edicion-contexto/edicion-contexto';
import { AlumnoNotas, NotaResponse, ModuloNotaResumen } from '../../notas/models/nota.model';
import { identificadorAlumno, etiquetaIdentificadorAlumno } from '../../../core/utils/identificador-utils';

@Component({
  selector: 'app-print-planilla',
  standalone: true,
  imports: [MatTooltipModule, EdicionContextoComponent],
  templateUrl: './print-planilla.html',
  styleUrl: './print-planilla.css',
})
export class PrintPlanillaComponent {
  idEdicion = input(0);
  modulos = input<ModuloNotaResumen[]>([]);
  activos = input<AlumnoNotas[]>([]);
  retirados = input<AlumnoNotas[]>([]);
  fecha = input('');

  notaDe(a: AlumnoNotas, idDpm: number): NotaResponse | undefined {
    return a.notas.find(n => n.id_detalle_programa_modulo === idDpm);
  }

  notaValor(a: AlumnoNotas, idDpm: number): number | null {
    const nota = this.notaDe(a, idDpm);
    return nota ? Math.floor(Number(nota.nota) + 0.5) : null;
  }

  promedioValor(a: AlumnoNotas): number | null {
    return a.notas.length > 0 ? Math.floor(Number(a.promedio) + 0.5) : null;
  }

  nombreAlumno(a: AlumnoNotas): string {
    return a.alumno ? `${a.alumno.apellido} ${a.alumno.nombre}` : 'Alumno sin datos';
  }

  identificadorAlumno(a: AlumnoNotas): string {
    return identificadorAlumno(a.alumno);
  }

  etiquetaIdentificadorAlumno(a: AlumnoNotas): string {
    return etiquetaIdentificadorAlumno(a.alumno);
  }

  inicialesAlumno(a: AlumnoNotas): string {
    if (!a.alumno) return '—';
    const ap = (a.alumno.apellido || '')[0] || '';
    const nm = (a.alumno.nombre || '')[0] || '';
    return `${ap}${nm}`.toUpperCase();
  }

  pagoModulo(a: AlumnoNotas, idDpm: number): boolean {
    return a.pagos_modulos?.[idDpm] ?? false;
  }
}