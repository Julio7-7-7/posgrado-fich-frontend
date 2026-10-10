import { Component, input, ViewEncapsulation } from '@angular/core';
import { TransaccionTranscript } from '../../pagos/models/pago.model';
import { OrdenPagoResponse } from '../../pagos/models/orden-pago.model';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';

export interface BoletasInformeData {
  numero: string;
  fecha: string;
  beca: string;
  ordenes: OrdenPagoResponse[];
  deuda: number;
  totalEsperado: number;
  pct: number;
}

@Component({
  selector: 'app-print-boleta',
  standalone: true,
  imports: [],
  templateUrl: './print-boleta.html',
  styleUrl: './print-boleta.css',
  encapsulation: ViewEncapsulation.None,
})
export class PrintBoletaComponent {
  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;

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