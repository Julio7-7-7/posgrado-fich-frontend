/**
 * Impresión de reportes.
 *
 * Los tres reportes comparten el mismo documento (encabezado navy + tablas), así que
 * el maquetado vive acá una sola vez y cada página solo arma sus tablas.
 */
export function encabezadoReporte(
  titulo: string,
  subtitulo: string,
  orientacion: 'landscape' | 'portrait',
): string {
  return `
    <style>
      @page { size: Letter ${orientacion}; margin: 12mm; }
      body { font-family: Arial, sans-serif; color: #0f172a; font-size: 11px; }
      h1 { font-size: 18px; margin: 0 0 2px; }
      .sub { color: #475569; font-size: 12px; margin-bottom: 14px; }
      h2 { font-size: 14px; margin: 16px 0 6px; border-bottom: 2px solid #1e3a8a; padding-bottom: 3px; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th { background: #1e3a8a; color: #fff; text-align: left; padding: 6px 8px; }
      td { border: 1px solid #dbe1ea; padding: 5px 8px; }
      tr:nth-child(even) td { background: #f1f5f9; }
      .num { text-align: right; font-variant-numeric: tabular-nums; }
      .tot { font-weight: 700; }
      .kpis { display: flex; gap: 28px; margin-bottom: 12px; }
      .kpi b { display: block; font-size: 20px; color: #1e3a8a; }
      .kpi span { font-size: 11px; color: #475569; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
    </style>
    <h1>${titulo}</h1>
    <div class="sub">${subtitulo}</div>`;
}

export function tablaImpresion(
  cabeceras: string[],
  filas: (string | number)[][],
  numericas: number[] = [],
): string {
  const th = cabeceras
    .map((c, i) => `<th class="${numericas.includes(i) ? 'num' : ''}">${c}</th>`)
    .join('');
  const tr = filas
    .map(f => `<tr>${f.map((v, i) => `<td class="${numericas.includes(i) ? 'num' : ''}">${v}</td>`).join('')}</tr>`)
    .join('');
  return `<table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table>`;
}

export function imprimirReporte(titulo: string, cuerpoHtml: string): void {
  const win = window.open('', '_blank', 'width=1200,height=800');
  if (!win) return;
  win.document.write(
    `<html><head><title>${titulo}</title></head><body>${cuerpoHtml}</body></html>`,
  );
  win.document.close();
  win.focus();
  win.print();
}
