import { ChangeDetectionStrategy, Component, computed, input, ViewEncapsulation } from '@angular/core';
import { OrdenPagoResponse } from '../../models/orden-pago.model';
import { LOGO_UAGRM, LOGO_UPGC } from '../../../../core/utils/imagenes';

/* Documento imprimible de la Orden de Pago.
   Feature-based: vive en features/pagos/imprimibles/orden-pago con sus
   propias reglas @page (vertical, media hoja carta). Compartido entre
   el diálogo de administración y el del estudiante. */
@Component({
  selector: 'app-print-orden',
  standalone: true,
  imports: [],
  templateUrl: './print-orden-pago.html',
  styleUrl: './print-orden-pago.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrintOrdenPagoComponent {
  orden = input.required<OrdenPagoResponse>();
  nombreFallback = input<string | null | undefined>(null);

  readonly LOGO_UAGRM = LOGO_UAGRM;
  readonly LOGO_UPGC = LOGO_UPGC;

  alumnoNombre = computed(() => {
    const o = this.orden();
    if (!o.alumno) return this.nombreFallback() ?? '—';
    return [o.alumno.apellido, o.alumno.nombre].filter(Boolean).join(' ');
  });

  registroOci = computed(() => {
    const a = this.orden().alumno;
    if (!a) return '—';
    return a.numero_registro || a.ci || '—';
  });

  fechaPorExtenso = computed(() => {
    const iso = this.orden().fecha_emision;
    if (!iso) return '—';
    const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
      'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return `${d.getDate()} del mes ${meses[d.getMonth()]} del año ${d.getFullYear()}`;
  });

  conceptoResumen = computed(() => {
    const items = this.orden().items;
    if (!items || items.length === 0) return '—';
    return items.map(i => `${i.concepto}: Bs ${this.fmt(i.monto)}`).join(' · ');
  });

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
}