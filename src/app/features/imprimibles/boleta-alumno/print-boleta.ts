import { Component, input } from '@angular/core';
import { TransaccionTranscript } from '../../pagos/models/pago.model';
import { OrdenPagoResponse } from '../../pagos/models/orden-pago.model';

export interface BoletasInformeData {
  numero: string;
  fecha: string;
  beca: string;
  ordenes: OrdenPagoResponse[];
}

@Component({
  selector: 'app-print-boleta',
  standalone: true,
  imports: [],
  templateUrl: './print-boleta.html',
  styleUrl: './print-boleta.css',
})
export class PrintBoletaComponent {
  informe = input<BoletasInformeData | null>(null);
  transacciones = input<TransaccionTranscript[]>([]);
  nombre = input('');
  edicion = input('');
  totalPagado = input(0);
  firmante = input('');

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  fecha(iso: string): string {
    if (!iso) return '—';
    return new Date(`${iso}T00:00:00`).toLocaleDateString('es-BO');
  }

  ordenEstado(o: OrdenPagoResponse): string {
    return o.estado === 'emitida' ? 'Pendiente de cobro' : o.estado === 'pagada' ? 'Pagada' : 'Anulada';
  }

  transEstado(t: TransaccionTranscript): string {
    return t.estado === 'confirmado' ? 'Confirmado' : 'Anulado';
  }
}