import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';

/* Documento imprimible del Compromiso de Pago (SCRUM-12). A diferencia de
   orden-pago (tarjeta fija de media hoja), el contenido es HTML libre de
   largo variable (texto legal redactado por el admin) — portrait, named
   page propia, sin altura fija. */
@Component({
  selector: 'app-print-compromiso-pago',
  standalone: true,
  imports: [],
  templateUrl: './print-compromiso-pago.html',
  styleUrl: './print-compromiso-pago.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintCompromisoPagoComponent {
  contenidoHtml = input.required<string>();
  alumnoNombre = input<string>('');

  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;
}
