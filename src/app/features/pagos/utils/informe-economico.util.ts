import { AlumnoPagosMatrix, ModuloPagosInfo, PagosEdicionData } from '../models/pago.model';
import { LOGO_FICH, LOGO_UPGC } from '../../../core/utils/imagenes';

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

function htmlFilaInforme(a: AlumnoPagosMatrix, modulos: ModuloPagosInfo[], numero: number): string {
  const celdas = modulos.map(m => {
    const c = cuotaDe(a, m.id_detalle_programa_modulo);
    const v = c && c.pagado > 0 ? fmtMonto(c.pagado) : '—';
    return `<td class="monto">${v}</td>`;
  }).join('');
  const deuda = deudaAlumno(a);
  const deudaCls = deuda === 0 ? 'deuda ok' : 'deuda';
  const filaCls = numero % 2 === 0 ? ' class="fila-par"' : '';
  return `<tr${filaCls}>
    <td class="num">${numero}</td>
    <td>${nombreAlumno(a)}</td>
    <td>${becaLabel(a)}</td>
    ${celdas}
    <td class="monto">${fmtMonto(a.matricula.pagado)}</td>
    <td class="monto">${fmtMonto(a.total_pagado)}</td>
    <td class="monto"><span class="${deudaCls}">${fmtMonto(deuda)}</span></td>
  </tr>`;
}

function fechaEmisionTexto(): string {
  return new Date().toLocaleDateString('es-BO', { day: '2-digit', month: 'long', year: 'numeric' });
}

export function htmlInformeEconomico(data: PagosEdicionData, ctx: InformeEconomicoContexto): string {
  const modulosOrdenados = [...data.modulos].sort((a, b) => a.orden - b.orden);
  const activos = data.alumnos.filter(a => a.estado !== 'retirado');

  // Últimas filas + totales + firma viajan juntas en un solo tbody con
  // break-inside:avoid, así si no entran todos en la primera hoja, se
  // llevan ~5 alumnos consigo a la segunda en vez de dejar la firma sola.
  const colaCount = Math.min(5, activos.length);
  const principales = activos.slice(0, activos.length - colaCount);
  const cola = activos.slice(activos.length - colaCount);
  const rowsPrincipales = principales.map((a, i) => htmlFilaInforme(a, modulosOrdenados, i + 1)).join('');
  const rowsCola = cola.map((a, i) => htmlFilaInforme(a, modulosOrdenados, principales.length + i + 1)).join('');

  const t = informeTotales(data.alumnos);
  const modThs = modulosOrdenados.map(m => `<th class="monto">M${m.orden}</th>`).join('');
  const modTds = modulosOrdenados.map(() => `<td></td>`).join('');
  const totalCols = 3 + modulosOrdenados.length + 3; // N° + Alumno + Beca + módulos + Matrícula/Subtotal/Deuda

  const identPartes: string[] = [];
  if (ctx.programa) {
    identPartes.push(`<span><b>Programa</b> ${ctx.programa}</span>`);
    if (ctx.version) identPartes.push(`<span><b>Versión</b> V${ctx.version}</span>`);
    if (ctx.edicion) identPartes.push(`<span><b>Edición</b> E${ctx.edicion}</span>`);
    if (ctx.semestre && ctx.anio) identPartes.push(`<span><b>Gestión</b> ${ctx.semestre}-${ctx.anio}</span>`);
  } else {
    identPartes.push(`<span><b>Edición</b> #${ctx.idEdicion}</span>`);
  }
  identPartes.push(`<span><b>Emitido el</b> ${fechaEmisionTexto()}</span>`);
  const ident = identPartes.join('<span class="sep">·</span>');

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: Letter landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; margin: 0; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
  .logo-img { width: 44px; max-height: 44px; object-fit: contain; flex-shrink: 0; }
  .head-txt { flex: 1; text-align: center; line-height: 1.25; }
  .universidad { font-size: 0.85rem; font-weight: 700; font-style: italic; color: #111827; }
  .institucion { font-size: 0.8rem; font-weight: 700; color: #111827; }
  .sub { font-size: 0.75rem; color: #475569; }
  .separador { border: none; border-top: 2px solid #4338ca; margin: 8px 0 10px; }
  .titulo { text-align:center; font-size:1rem; font-weight:800; letter-spacing:.1em; color:#3730a3; margin: 0 0 6px; text-transform: uppercase; }
  .ident { text-align: center; font-size: 0.75rem; color: #334155; margin-bottom: 12px; }
  .ident b { color: #4338ca; font-weight: 700; margin-right: 3px; }
  .ident .sep { color: #cbd5e1; margin: 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 0.68rem; table-layout: auto; border: 1px solid #4338ca; }
  thead { display: table-header-group; }
  th { background: #4338ca; color: #fff; padding: 5px 7px; text-align: left; font-weight: 700; border: 1px solid rgba(255,255,255,.2); white-space: nowrap; }
  th.monto, td.monto { text-align: right; }
  th.num, td.num { text-align: center; }
  td { padding: 4px 7px; border: 1px solid #e2e8f0; white-space: nowrap; }
  td.num { color: #64748b; font-variant-numeric: tabular-nums; }
  tr { break-inside: avoid; }
  tr.fila-par td { background: #f8fafc; }
  tbody.cola { break-inside: avoid; }
  tr.totales td { font-weight: 800; background: #eef2ff; border-top: 2px solid #4338ca; }
  tr.totales td.monto { color: #3730a3; }
  .deuda { font-weight: 700; color: #be123c; }
  .deuda.ok { color: #047857; }
  .firmas { display: flex; justify-content: center; margin-top: 28px; margin-bottom: 6px; }
  .firma { width: 46%; border-top: 1px solid #94a3b8; padding-top: 8px; text-align: center; }
  .firma-nombre { display: block; font-size: 0.78rem; color: #111827; font-weight: 700; }
  .firma-cargo { display: block; font-size: 0.68rem; color: #64748b; margin-top: 2px; }
</style></head><body>
  <div class="head">
    <img src="${LOGO_FICH}" class="logo-img" alt="FICH">
    <div class="head-txt">
      <div class="universidad">Universidad Autónoma "Gabriel René Moreno"</div>
      <div class="institucion">Facultad Integral del Chaco</div>
      <div class="sub">Unidad de Postgrado Chaco</div>
    </div>
    <img src="${LOGO_UPGC}" class="logo-img" alt="Unidad de Postgrado Chaco">
  </div>
  <hr class="separador">
  <div class="titulo">Informe Económico de la Edición</div>
  <div class="ident">${ident}</div>
  <table>
    <thead><tr><th class="num">N°</th><th>Alumno</th><th>Beca</th>${modThs}<th class="monto">Matrícula</th><th class="monto">Subtotal</th><th class="monto">Deuda</th></tr></thead>
    ${rowsPrincipales ? `<tbody>${rowsPrincipales}</tbody>` : ''}
    <tbody class="cola">
      ${rowsCola}
      <tr class="totales"><td colspan="3">TOTALES</td>${modTds}<td></td><td class="monto">${fmtMonto(t.pagado)}</td><td class="monto">${fmtMonto(t.deuda)}</td></tr>
      <tr><td colspan="${totalCols}">
        <div class="firmas">
          <div class="firma">
            <span class="firma-nombre">${ctx.usuarioSesion || '—'}</span>
            <span class="firma-cargo">Responsable de Pagos</span>
          </div>
        </div>
      </td></tr>
    </tbody>
  </table>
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
