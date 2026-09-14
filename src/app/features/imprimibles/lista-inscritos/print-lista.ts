import { Component, input } from '@angular/core';
import { InscripcionEdicionItem } from '../../inscripciones/models/inscripcion-edicion.model';

@Component({
  selector: 'app-print-lista',
  standalone: true,
  imports: [],
  templateUrl: './print-lista.html',
  styleUrl: './print-lista.css',
})
export class PrintListaComponent {
  items = input<InscripcionEdicionItem[]>([]);
  contexto = input('');
  fecha = input('');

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