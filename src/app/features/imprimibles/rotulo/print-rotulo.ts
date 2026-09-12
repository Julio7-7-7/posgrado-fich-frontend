import { Component, computed, input } from '@angular/core';
import { InscripcionEdicionItem } from '../../inscripciones/models/inscripcion-edicion.model';
import { nombreCompleto, inicialesNombre } from '../../../core/utils/nombre-utils';
import { LOGO_UPGC } from '../../../core/utils/imagenes';

const POR_PAGINA = 6;

@Component({
  selector: 'app-print-rotulo',
  standalone: true,
  imports: [],
  templateUrl: './print-rotulo.html',
  styleUrl: './print-rotulo.css',
})
export class PrintRotuloComponent {
  items = input<InscripcionEdicionItem[]>([]);
  contexto = input('');

  nombreCompleto = nombreCompleto;
  inicialesNombre = inicialesNombre;
  readonly logoUpgc = LOGO_UPGC;

  paginas = computed(() => {
    const out: InscripcionEdicionItem[][] = [];
    const sel = this.items();
    for (let i = 0; i < sel.length; i += POR_PAGINA) {
      out.push(sel.slice(i, i + POR_PAGINA));
    }
    return out;
  });
}