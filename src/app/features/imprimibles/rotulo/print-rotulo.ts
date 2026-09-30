import { Component, computed, input, ViewEncapsulation } from '@angular/core';
import { InscripcionEdicionItem } from '../../inscripciones/models/inscripcion-edicion.model';
import { nombreCompleto } from '../../../core/utils/nombre-utils';
import { LOGO_UPGC, LOGO_FICH } from '../../../core/utils/imagenes';

// Hoja carta vertical, márgenes 10mm/12mm: alto útil ≈ 259mm. Cada rótulo
// mide 5cm + 4mm de separación → 4 por hoja (216mm) entran con margen real;
// un 5° (266mm) ya no entra y forzaría una 2ª página a mitad del grupo.
const POR_PAGINA = 4;

@Component({
  selector: 'app-print-rotulo',
  standalone: true,
  imports: [],
  templateUrl: './print-rotulo.html',
  styleUrl: './print-rotulo.css',
  encapsulation: ViewEncapsulation.None,
})
export class PrintRotuloComponent {
  items = input<InscripcionEdicionItem[]>([]);
  programa = input('');
  periodo = input('');

  nombreCompleto = nombreCompleto;
  readonly logoUpgc = LOGO_UPGC;
  readonly logoFich = LOGO_FICH;

  paginas = computed(() => {
    const out: InscripcionEdicionItem[][] = [];
    const sel = this.items();
    for (let i = 0; i < sel.length; i += POR_PAGINA) {
      out.push(sel.slice(i, i + POR_PAGINA));
    }
    return out;
  });
}