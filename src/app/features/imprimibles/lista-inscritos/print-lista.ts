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
}