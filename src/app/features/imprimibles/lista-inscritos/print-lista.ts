import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { InscripcionEdicionItem } from '../../inscripciones/models/inscripcion-edicion.model';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';

/* Documento imprimible de la Lista de Inscritos.
   Feature-based: vive en features/imprimibles/lista con su propia regla
   @page (horizontal, Letter landscape). encapsulation: None es
   OBLIGATORIO para que el @page global de print-lista.css se aplique;
   sin esto Angular scopea el CSS y el navegador ignora la orientación. */
@Component({
  selector: 'app-print-lista',
  standalone: true,
  imports: [],
  templateUrl: './print-lista.html',
  styleUrl: './print-lista.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintListaComponent {
  items = input<InscripcionEdicionItem[]>([]);
  programa = input('');
  version = input<number | string>('');
  codigo = input('');
  edicion = input<number | string>('');
  semestre = input('');
  fecha = input('');
  precio = input<number | null>(null);
  matricula = input<number | null>(null);

  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;

  numeroRegistro(item: InscripcionEdicionItem): string {
    if (item.modalidad.trim().toLowerCase() === 'profesionales') {
      return item.numero_titulo_provision || '—';
    }
    return item.alumno.numero_registro || '—';
  }

  formatoDescuento(item: InscripcionEdicionItem): string {
    return item.descuento_aplicado > 0 ? `${item.descuento_aplicado}%` : '—';
  }
}