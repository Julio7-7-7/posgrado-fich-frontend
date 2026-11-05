import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { AlumnoListaModulo } from '../../detalle-programa-modulo/models/lista-modulo.model';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';

/* Documento imprimible de la Lista de Programación de Módulo (SCRUM-20).
   Feature-based: vive en features/imprimibles/lista-modulo con su propia
   regla @page (horizontal, Letter landscape) independiente de lista-inscritos.
   encapsulation: None es OBLIGATORIO para que el @page de print-lista-modulo.css
   se aplique — sin esto Angular scopea el CSS y el navegador ignora la orientación. */
@Component({
  selector: 'app-print-lista-modulo',
  standalone: true,
  imports: [],
  templateUrl: './print-lista-modulo.html',
  styleUrl: './print-lista-modulo.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintListaModuloComponent {
  alumnos = input<AlumnoListaModulo[]>([]);
  programa = input('');
  programaCodigo = input<string | null>(null);
  moduloNombre = input('');
  moduloSigla = input('');
  moduloOrden = input<number | string>('');
  edicion = input<number | string>('');
  incluyoNoPagados = input(false);
  fecha = input('');

  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;
}
