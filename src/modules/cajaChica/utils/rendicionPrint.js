function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function fmtMoney(val, moneda = 'PEN') {
  const sym = String(moneda).toUpperCase() === 'USD' ? 'US$' : 'S/'
  return `${sym} ${Number(val || 0).toFixed(2)}`
}

export function imprimirHojaRendicion(data, formato = 'A4') {
  if (!data || !data.sesion) return
  const { sucursal, caja, sesion, movimientos = [], vales = [], arqueos = [], totales = [], auditoria = [], resumen_por_categoria = [], monto_vales_pendientes = 0 } = data
  const moneda = caja?.moneda_id || 'PEN'
  const isTicket = String(formato).toUpperCase() === '80MM'

  const catRows = resumen_por_categoria
    .map(
      (c) => `
      <tr>
        <td>${esc(c.categoria)}</td>
        <td style="text-align:center">${c.cantidad}</td>
        <td style="text-align:right">${fmtMoney(c.total, moneda)}</td>
      </tr>`
    )
    .join('')

  const movRows = movimientos
    .map(
      (m) => `
      <tr style="${m.estado === 'ANULADO' ? 'opacity:0.5;text-decoration:line-through;' : ''}">
        <td>${esc(m.fecha_comprobante || (m.created_at ? new Date(m.created_at).toLocaleDateString('es-PE') : '-'))}</td>
        <td>${esc(m.tipo_movimiento)}<br/><span class="muted">${esc(m.metodo_pago_nombre || (['1', '01'].includes(String(m.metodo_pago_id || '1')) ? 'EFECTIVO' : m.metodo_pago_id))}</span></td>
        <td>${esc(m.categoria_nombre || '-')}${m.area_destino ? ` / ${esc(m.area_destino)}` : ''}</td>
        <td>${esc(m.concepto)}</td>
        <td>${m.serie && m.correlativo ? `${esc(m.serie)}-${esc(m.correlativo)}` : '-'}</td>
        <td style="text-align:right">${fmtMoney(m.total, moneda)}</td>
      </tr>`
    )
    .join('')

  const totalesRows = totales
    .map(
      (t) => `
      <tr>
        <td>${esc(['1', '01'].includes(String(t.metodo_pago_id)) ? 'EFECTIVO' : t.metodo_pago_id)}</td>
        <td style="text-align:right">${fmtMoney(t.monto_sistema, moneda)}</td>
        <td style="text-align:right">${fmtMoney(t.monto_declarado, moneda)}</td>
        <td style="text-align:right">${fmtMoney(t.diferencia, moneda)}</td>
        <td>${esc(t.resolucion_diferencia || '-')}</td>
      </tr>`
    )
    .join('')

  const audRows = auditoria
    .map((a) => {
      const sAnt = a.saldo_anterior === null || a.saldo_anterior === undefined ? 'RESERVADO' : fmtMoney(a.saldo_anterior, moneda)
      const sNuevo = a.saldo_nuevo === null || a.saldo_nuevo === undefined ? 'RESERVADO' : fmtMoney(a.saldo_nuevo, moneda)
      const doc = a.mov_serie && a.mov_correlativo ? `${a.mov_serie}-${a.mov_correlativo}` : a.metadata?.correlativo || '-'
      return `
      <tr>
        <td>${esc(a.created_at ? new Date(a.created_at).toLocaleString('es-PE') : '-')}</td>
        <td>${esc(a.accion)}</td>
        <td>${esc(a.usuario_nombre || '-')}</td>
        <td>${esc(a.motivo || '-')} ${doc !== '-' ? `<span class="muted">(${esc(doc)})</span>` : ''}</td>
        <td style="text-align:right">${sAnt}</td>
        <td style="text-align:right">${fmtMoney(a.monto_afectado, moneda)}</td>
        <td style="text-align:right"><strong>${sNuevo}</strong></td>
      </tr>`
    })
    .join('')

  const cierre = totales[0] || null
  const widthCss = isTicket ? '76mm' : '190mm'
  const fontSize = isTicket ? '10px' : '11px'

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Rendición Caja Chica ${esc(caja?.identificador_caja || '')}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 12px auto; width: ${widthCss}; font-size: ${fontSize}; }
    h1, h2, h3 { margin: 0 0 6px; }
    .muted { color: #475569; font-size: 0.9em; }
    .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; margin-bottom: 10px; }
    .grid { display: grid; grid-template-columns: repeat(${isTicket ? 2 : 4}, 1fr); gap: 6px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 4px; text-align: left; }
    th { background: #f1f5f9; font-size: 0.9em; }
    .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 32px; text-align: center; }
    .firma-linea { border-top: 1px solid #334155; padding-top: 4px; }
    @media print { @page { margin: ${isTicket ? '4mm' : '12mm'}; } }
  </style>
</head>
<body>
  <div class="box">
    <h2>${esc(sucursal?.razon_social || sucursal?.nombre_comercial || 'EMPRESA')}</h2>
    <div class="muted">RUC: ${esc(sucursal?.ruc || '-')} · Sede: ${esc(sucursal?.sucursal_nombre || '-')}</div>
    <h3 style="margin-top:6px;">HOJA DE RENDICIÓN DE CAJA CHICA (${esc(caja?.identificador_caja || '-')})</h3>
    <div class="muted">Fondo: ${esc(caja?.nombre || sesion.caja_nombre)} · Responsable: ${esc(caja?.responsable_nombre || sesion.usuario_nombre || '-')} · Estado: <strong>${esc(sesion.estado)}</strong></div>
  </div>

  <div class="box grid">
    <div><span class="muted">Fondo Fijo</span><br/><strong>${fmtMoney(caja?.monto_fondo_fijo, moneda)}</strong></div>
    <div><span class="muted">Inicial Sesión</span><br/><strong>${fmtMoney(sesion.monto_inicial, moneda)}</strong></div>
    <div><span class="muted">Reposiciones</span><br/><strong>${fmtMoney(sesion.monto_reembolsado, moneda)}</strong></div>
    <div><span class="muted">Ingresos / Devol.</span><br/><strong>${fmtMoney(sesion.monto_otros_ingresos || 0, moneda)}</strong></div>
    <div><span class="muted">Gastos</span><br/><strong>${fmtMoney(sesion.monto_gastado, moneda)}</strong></div>
    <div><span class="muted">Vales Por Rendir</span><br/><strong>${fmtMoney(monto_vales_pendientes, moneda)}</strong></div>
    <div><span class="muted">Saldo Teórico</span><br/><strong>${sesion.monto_sistema !== null ? fmtMoney(sesion.monto_sistema, moneda) : 'RESERVADO'}</strong></div>
    ${cierre ? `<div><span class="muted">Arqueo Físico</span><br/><strong>${fmtMoney(cierre.monto_declarado, moneda)}</strong></div>` : ''}
    ${cierre ? `<div><span class="muted">Diferencia</span><br/><strong>${fmtMoney(cierre.diferencia, moneda)}</strong></div>` : ''}
  </div>

  ${resumen_por_categoria.length > 0 ? `
  <h3>Resumen por Categoría Operativa</h3>
  <table>
    <thead><tr><th>Categoría</th><th style="text-align:center">Cant.</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>${catRows}</tbody>
  </table>` : ''}

  <h3>Detalle de Movimientos (${movimientos.length})</h3>
  <table>
    <thead><tr><th>Fecha</th><th>Tipo</th><th>Cat./Área</th><th>Concepto</th><th>Doc.</th><th style="text-align:right">Monto</th></tr></thead>
    <tbody>${movRows || '<tr><td colspan="6" style="text-align:center">Sin movimientos</td></tr>'}</tbody>
  </table>

  ${totales.length > 0 ? `
  <h3>Conciliación de Cierre por Método de Pago</h3>
  <table>
    <thead><tr><th>Método</th><th style="text-align:right">Sistema</th><th style="text-align:right">Declarado</th><th style="text-align:right">Diferencia</th><th>Resolución</th></tr></thead>
    <tbody>${totalesRows}</tbody>
  </table>` : ''}

  ${vales.length > 0 ? `<div class="box"><strong>Vales Provisionales:</strong> ${vales.map((v) => `${esc(v.correlativo)} (${esc(v.beneficiario_nombre)}: ${fmtMoney(v.monto_entregado, moneda)} - ${esc(v.estado)})`).join(' · ')}</div>` : ''}

  ${arqueos.length > 0 ? `<div class="box"><strong>Arqueo por Denominaciones:</strong> ${arqueos.map((a) => `${fmtMoney(a.denominacion, moneda)} x ${a.cantidad} = ${fmtMoney(a.subtotal, moneda)}`).join(' | ')}</div>` : ''}

  ${auditoria.length > 0 ? `
  <h3>Bitácora de Auditoría y Evolución de Saldos (${auditoria.length})</h3>
  <table>
    <thead><tr><th>Fecha/Hora</th><th>Acción</th><th>Usuario</th><th>Concepto / Doc.</th><th style="text-align:right">Saldo Ant.</th><th style="text-align:right">Operado</th><th style="text-align:right">Saldo Nuevo</th></tr></thead>
    <tbody>${audRows}</tbody>
  </table>` : ''}

  <div class="firmas">
    <div class="firma-linea">Responsable de Caja Chica<br/><span class="muted">${esc(caja?.responsable_nombre || sesion.usuario_nombre || '')}</span></div>
    <div class="firma-linea">VoBo Administración</div>
  </div>
  <script>window.onload = () => { window.print(); }</script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=920,height=720')
  if (win) {
    win.document.open()
    win.document.write(html)
    win.document.close()
  }
}
