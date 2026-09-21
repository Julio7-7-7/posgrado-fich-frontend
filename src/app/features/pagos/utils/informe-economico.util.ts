import { AlumnoPagosMatrix, ModuloPagosInfo, PagosEdicionData } from '../models/pago.model';

export interface InformeEconomicoContexto {
  idEdicion: number;
  usuarioSesion: string;
  programa?: string;
  version?: number;
  edicion?: number;
  anio?: number | null;
  semestre?: number | null;
}

function fmtMonto(n: number): string {
  return Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function deudaAlumno(a: AlumnoPagosMatrix): number {
  return Math.max(0, Math.round((a.total_esperado - a.total_pagado) * 100) / 100);
}

function nombreAlumno(a: AlumnoPagosMatrix): string {
  return a.alumno ? `${a.alumno.apellido} ${a.alumno.nombre}` : 'Alumno sin datos';
}

function becaLabel(a: AlumnoPagosMatrix): string {
  const tipo = a.beca_tipo || null;
  if (a.beca_activa) return tipo || '—';
  if (a.beca_motivo) return tipo || '—';
  return '—';
}

function cuotaDe(a: AlumnoPagosMatrix, idDpm: number) {
  return a.cuotas.find(c => c.id_detalle_programa_modulo === idDpm);
}

function informeTotales(alumnos: AlumnoPagosMatrix[]): { esperado: number; pagado: number; deuda: number } {
  let esperado = 0, pagado = 0;
  for (const a of alumnos) {
    esperado += a.total_esperado;
    pagado += a.total_pagado;
  }
  return { esperado, pagado, deuda: Math.max(0, esperado - pagado) };
}

function htmlFilaInforme(a: AlumnoPagosMatrix, modulos: ModuloPagosInfo[]): string {
  const celdas = modulos.map(m => {
    const c = cuotaDe(a, m.id_detalle_programa_modulo);
    const v = c && c.pagado > 0 ? fmtMonto(c.pagado) : '—';
    return `<td class="monto">${v}</td>`;
  }).join('');
  const deuda = deudaAlumno(a);
  const deudaCls = deuda === 0 ? 'deuda ok' : 'deuda';
  return `<tr>
    <td>${nombreAlumno(a)}</td>
    <td>${becaLabel(a)}</td>
    ${celdas}
    <td class="monto">${fmtMonto(a.matricula.pagado)}</td>
    <td class="monto">${fmtMonto(a.total_pagado)}</td>
    <td class="monto"><span class="${deudaCls}">${fmtMonto(deuda)}</span></td>
  </tr>`;
}

function subtituloContexto(ctx: InformeEconomicoContexto): string {
  if (!ctx.programa) return `Edición #${ctx.idEdicion}`;
  const partes = [ctx.programa];
  if (ctx.version) partes.push(`V${ctx.version}`);
  if (ctx.edicion) partes.push(`Ed. ${ctx.edicion}`);
  if (ctx.semestre && ctx.anio) partes.push(`${ctx.semestre}-${ctx.anio}`);
  return partes.join(' · ');
}

export function htmlInformeEconomico(data: PagosEdicionData, ctx: InformeEconomicoContexto): string {
  const modulosOrdenados = [...data.modulos].sort((a, b) => a.orden - b.orden);
  const activos = data.alumnos.filter(a => a.estado !== 'retirado');
  const rows = activos.map(a => htmlFilaInforme(a, modulosOrdenados)).join('');
  const t = informeTotales(data.alumnos);
  const modThs = modulosOrdenados.map(m => `<th class="monto">M${m.orden}</th>`).join('');
  const modTds = modulosOrdenados.map(() => `<td></td>`).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: Letter landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; margin: 0; }
  .head { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 14px; }
  .logo { width: 52px; height: 52px; border-radius: 12px; background: linear-gradient(135deg,#1e3a8a,#15803d); color:#fff; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:1.1rem; letter-spacing:.05em; }
  .head-txt { line-height: 1.25; }
  .institucion { font-size: 1.05rem; font-weight: 800; color: #1e3a8a; }
  .sub { font-size: 0.8rem; color: #475569; }
  .titulo { text-align:center; font-size:1rem; font-weight:800; letter-spacing:.12em; color:#1e3a8a; margin: 0 0 4px; }
  .numero { text-align:center; font-size:0.8rem; color:#475569; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 0.72rem; table-layout: auto; }
  th { background: #1e3a8a; color: #fff; padding: 7px 8px; text-align: left; font-weight: 700; border: 1px solid #1e3a8a; white-space: nowrap; }
  th.monto, td.monto { text-align: right; }
  td { padding: 6px 8px; border: 1px solid #cbd5e1; white-space: nowrap; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  tfoot td { font-weight: 800; background: #eef2ff; border-top: 2px solid #1e3a8a; }
  tfoot td.monto { color: #1e3a8a; }
  .deuda { font-weight: 700; color: #b91c1c; }
  .deuda.ok { color: #15803d; }
  .firmas { display: flex; justify-content: center; margin-top: 44px; }
  .firma { width: 46%; border-top: 1px solid #94a3b8; padding-top: 8px; text-align: center; font-size: 0.72rem; color: #334155; font-weight: 700; }
</style></head><body>
  <div class="head">
    <div class="logo">FICH</div>
    <div class="head-txt">
      <div class="institucion">Facultad Integral del Chaco — FICH</div>
      <div class="sub">Unidad de Postgrado Chaco</div>
    </div>
  </div>
  <div class="titulo">INFORME ECONÓMICO DE LA EDICIÓN</div>
  <div class="numero">${subtituloContexto(ctx)}</div>
  <table>
    <thead><tr><th>Alumno</th><th>Beca</th>${modThs}<th class="monto">Matrícula</th><th class="monto">Subtotal</th><th class="monto">Deuda</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><td colspan="2">TOTALES</td>${modTds}<td></td><td class="monto">${fmtMonto(t.pagado)}</td><td class="monto">${fmtMonto(t.deuda)}</td></tr></tfoot>
  </table>
  <div class="firmas">
    <div class="firma">${ctx.usuarioSesion || 'Firma del responsable'}</div>
  </div>
</body></html>`;
}

export function imprimirInformeEconomico(data: PagosEdicionData, ctx: InformeEconomicoContexto): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('style', 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;');
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) return;

  doc.open();
  doc.write(htmlInformeEconomico(data, ctx));
  doc.close();

  iframe.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1000);
  };
}
