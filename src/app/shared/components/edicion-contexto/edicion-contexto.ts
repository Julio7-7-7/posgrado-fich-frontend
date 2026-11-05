import { Component, Input, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { EdicionService } from '../../../features/edicion/services/edicion.service';
import { mediaUrl } from '../../../core/services/media.service';

@Component({
  selector: 'app-edicion-contexto',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './edicion-contexto.html',
  styleUrl: './edicion-contexto.css',
})
export class EdicionContextoComponent implements OnInit {
  @Input({ required: true }) idEdicion = 0;
  @Input() layout: 'inline' | 'stacked' | 'card' = 'inline';
  @Input() titulo: string | null = null;
  @Input() tituloIcon = 'how_to_reg';
  @Input() mostrarPrecios = false;

  private edicionService = inject(EdicionService);

  cargando = signal(true);
  error = signal(false);
  datos = signal<{ programa: string; tipoPrograma: string | null; version: number; codigo: string | null; codigoCompuesto: string | null; edicion: number; anio: number | null; semestre: number | null; estado: string; foto: string | null; precio: number | null; matricula: number | null } | null>(null);

  contexto = computed(() => this.datos());

  ngOnInit(): void {
    if (!this.idEdicion) {
      this.cargando.set(false);
      this.error.set(true);
      return;
    }
    this.edicionService.getById(this.idEdicion).subscribe({
      next: ed => {
        const pv = ed.programa_version;
        this.datos.set({
          programa: pv?.programa?.nombre_programa ?? 'Programa',
          tipoPrograma: pv?.programa?.tipo_programa?.nombre ?? null,
          version: pv?.version ?? 0,
          codigo: pv?.programa?.codigo ?? null,
          codigoCompuesto: pv?.codigo_compuesto ?? null,
          edicion: ed.edicion,
          anio: ed.anio ?? null,
          semestre: ed.semestre ?? null,
          estado: ed.estado,
          foto: pv?.foto ?? null,
          precio: ed.precio ?? null,
          matricula: ed.matricula ?? null,
        });
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.error.set(true);
      },
    });
  }

  estadoLabel(estado: string): string {
    const map: Record<string, string> = {
      programado: 'Programado',
      en_curso: 'En curso',
      reprogramado: 'Reprogramado',
      finalizado: 'Finalizado',
    };
    return map[estado] ?? estado;
  }

  estadoClass(estado: string): string {
    return `est-${estado}`;
  }

  getFotoUrl(foto: string): string {
    return mediaUrl(foto);
  }
}