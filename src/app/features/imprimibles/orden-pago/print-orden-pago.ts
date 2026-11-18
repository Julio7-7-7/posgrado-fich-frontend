import { ChangeDetectionStrategy, Component, computed, input, ViewEncapsulation } from '@angular/core';
import { OrdenPagoResponse } from '../../pagos/models/orden-pago.model';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';
import { aFechaDisplay } from '../../../core/utils/date-utils';
import { montoEnLetras } from '../../../core/utils/monto-letras';
import { identificadorAlumno } from '../../../core/utils/identificador-utils';

interface FilaResumen {
  concepto: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

/* Documento imprimible de la Orden de Pago.
   Feature-based: vive en features/imprimibles/orden-pago con sus
   propias reglas @page (vertical, tarjeta de ancho completo en la MITAD
   SUPERIOR de la carta). Compartido entre el diálogo de administración
   y el del estudiante. */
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

  readonly LOGO_FICH = LOGO_FICH;
  readonly LOGO_UPGC = LOGO_UPGC;

  alumnoNombre = computed(() => {
    const o = this.orden();
    if (!o.alumno) return this.nombreFallback() ?? '—';
    return [o.alumno.apellido, o.alumno.nombre].filter(Boolean).join(' ');
  });

  registroOci = computed(() => identificadorAlumno(this.orden().alumno));

  fechaCorta = computed(() => aFechaDisplay(this.orden().fecha_emision));

  totalLiteral = computed(() => montoEnLetras(this.orden().monto_total));

  totalNumero = computed(() => this.fmt(this.orden().monto_total));

  /* TODO confirmar el campo real: probamos varios nombres típicos
     (creado_por, usuario, usuario_creacion) porque no vimos el modelo
     OrdenPagoResponse. Reemplazar por el campo correcto una vez confirmado. */
  emitidaPor = computed(() => {
    const o = this.orden() as any;
    return (
      o.creado_por ||
      o.usuario_creacion ||
      o.usuario?.nombre_completo ||
      o.usuario?.nombre ||
      o.emitido_por ||
      '—'
    );
  });

  programaCompleto = computed(() => {
    const e = this.orden().edicion;
    if (!e) return '—';
    return e.tipo_programa || e.programa || '—';
  });

  /* Agrupa los items: la Matrícula (y cualquier concepto que no sea
     "Cuota N del Módulo...") queda en su propia fila; todas las cuotas
     de módulo se juntan en una sola fila con la cantidad total, un
     precio unitario promedio (subtotal / cantidad, por si alguna cuota
     difiere en centavos) y la suma de sus montos. */
  filasResumen = computed<FilaResumen[]>(() => {
    const items = this.orden().items ?? [];
    const filas: FilaResumen[] = [];
    let cuotasCantidad = 0;
    let cuotasSubtotal = 0;

    for (const item of items) {
      if (/^cuota\s*\d+/i.test(item.concepto)) {
        cuotasCantidad += 1;
        cuotasSubtotal += Number(item.monto || 0);
      } else {
        const monto = Number(item.monto || 0);
        filas.push({ concepto: item.concepto, cantidad: 1, precioUnitario: monto, subtotal: monto });
      }
    }

    if (cuotasCantidad > 0) {
      const etiqueta = cuotasCantidad === 1 ? 'Cuota de módulo' : 'Cuotas de módulos';
      filas.push({
        concepto: etiqueta,
        cantidad: cuotasCantidad,
        precioUnitario: cuotasSubtotal / cuotasCantidad,
        subtotal: cuotasSubtotal,
      });
    }

    return filas;
  });

  fmt(n: number): string {
    return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
}