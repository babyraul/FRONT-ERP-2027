function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function imprimirGuiaPdf(guia) {
  if (!guia) return false

  const tipoTitulo =
    guia.tipo_comprobante_id === '31'
      ? 'GUÍA DE REMISIÓN TRANSPORTISTA ELECTRÓNICA'
      : 'GUÍA DE REMISIÓN REMITENTE ELECTRÓNICA'

  const numeroComprobante = `${guia.serie || ''}-${String(guia.correlativo || '').padStart(6, '0')}`
  const modalidadLabel = guia.modalidad_transporte === '01' ? '01 - Transporte Público' : '02 - Transporte Privado'
  const items = Array.isArray(guia.items) ? guia.items : []

  const filasHtml = items
    .map(
      (it, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-family:monospace;">${escapeHtml(it.producto_codigo || '-')}</td>
        <td>
          <strong>${escapeHtml(it.producto_nombre || '-')}</strong>
          ${it.presentacion_nombre ? `<div style="font-size:11px;color:#555;">Pres: ${escapeHtml(it.presentacion_nombre)}</div>` : ''}
          ${it.codigo_lote ? `<div style="font-size:11px;color:#555;">Lote: ${escapeHtml(it.codigo_lote)}</div>` : ''}
        </td>
        <td style="text-align:center;">${escapeHtml(it.presentacion_um || it.unidad_medida_id || 'NIU')}</td>
        <td style="text-align:right;font-weight:bold;">${Number(it.cantidad || 0).toFixed(2)}</td>
        <td style="text-align:right;">${Number(it.peso_total || 0).toFixed(2)} kg</td>
      </tr>`
    )
    .join('')

  const transporteHtml =
    guia.modalidad_transporte === '01'
      ? `
        <div><strong>Modalidad:</strong> ${escapeHtml(modalidadLabel)}</div>
        <div><strong>Transportista:</strong> ${escapeHtml(guia.transportista_razon_social || '-')} (RUC: ${escapeHtml(guia.transportista_ruc || '-')})</div>
        <div><strong>Registro MTC:</strong> ${escapeHtml(guia.transportista_mtc || '-')}</div>
      `
      : `
        <div><strong>Modalidad:</strong> ${escapeHtml(modalidadLabel)}</div>
        <div><strong>Conductor:</strong> ${escapeHtml(guia.conductor_nombre || '-')} (Doc: ${escapeHtml(guia.conductor_documento || '-')})</div>
        <div><strong>Licencia:</strong> ${escapeHtml(guia.conductor_licencia || '-')} &nbsp;|&nbsp; <strong>Placa:</strong> ${escapeHtml(guia.vehiculo_placa || '-')}</div>
      `

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(tipoTitulo)} ${escapeHtml(numeroComprobante)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; margin: 24px; font-size: 12px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #01a59c; padding-bottom: 12px; margin-bottom: 16px; }
    .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; }
    .box-title { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #01a59c; margin-bottom: 6px; }
    .doc-box { border: 2px solid #111827; border-radius: 6px; padding: 10px 16px; text-align: center; min-width: 240px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; text-align: left; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-weight: bold; font-size: 11px; background: #e2e8f0; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h2 style="margin:0 0 4px 0;">${escapeHtml(guia.sucursal_razon_social || guia.sucursal_nombre || 'EMPRESA')}</h2>
      <div>RUC: ${escapeHtml(guia.sucursal_ruc || '-')}</div>
      <div>${escapeHtml(guia.sucursal_direccion || guia.almacen_direccion || '')}</div>
      <div>Almacén Origen: ${escapeHtml(guia.almacen_nombre || '-')}</div>
    </div>
    <div class="doc-box">
      <div style="font-size:11px;font-weight:bold;">${escapeHtml(tipoTitulo)}</div>
      <div style="font-size:18px;font-weight:900;margin:6px 0;font-family:monospace;">${escapeHtml(numeroComprobante)}</div>
      <div class="badge">Estado: ${escapeHtml(guia.estado)} · SUNAT: ${escapeHtml(guia.estado_sunat)}</div>
    </div>
  </div>

  <div class="grid-2">
    <div class="box">
      <div class="box-title">Datos del Destinatario</div>
      <div><strong>Razón Social / Nombre:</strong> ${escapeHtml(guia.cliente_nombre || '-')}</div>
      <div><strong>Documento:</strong> ${escapeHtml(guia.cliente_documento || '-')}</div>
      ${guia.venta_serie ? `<div><strong>Venta Referencia:</strong> ${escapeHtml(guia.venta_serie)}-${escapeHtml(guia.venta_correlativo)}</div>` : ''}
    </div>
    <div class="box">
      <div class="box-title">Fechas y Motivo de Traslado</div>
      <div><strong>Fecha Emisión:</strong> ${escapeHtml(String(guia.fecha_emision || '').slice(0, 10))} &nbsp;|&nbsp; <strong>Inicio Traslado:</strong> ${escapeHtml(String(guia.fecha_traslado || '').slice(0, 10))}</div>
      <div><strong>Motivo:</strong> ${escapeHtml(guia.motivo_traslado_id || '')} - ${escapeHtml(guia.motivo_traslado_desc || '')}</div>
      ${guia.descripcion_traslado ? `<div><strong>Descripción:</strong> ${escapeHtml(guia.descripcion_traslado)}</div>` : ''}
    </div>
  </div>

  <div class="grid-2">
    <div class="box">
      <div class="box-title">Punto de Partida</div>
      <div><strong>Ubigeo:</strong> ${escapeHtml(guia.ubigeo_partida)} (${escapeHtml(guia.ubigeo_partida_desc || '')})</div>
      <div><strong>Dirección:</strong> ${escapeHtml(guia.direccion_partida)}</div>
    </div>
    <div class="box">
      <div class="box-title">Punto de Llegada</div>
      <div><strong>Ubigeo:</strong> ${escapeHtml(guia.ubigeo_llegada)} (${escapeHtml(guia.ubigeo_llegada_desc || '')})</div>
      <div><strong>Dirección:</strong> ${escapeHtml(guia.direccion_llegada)}</div>
    </div>
  </div>

  <div class="box">
    <div class="box-title">Datos del Transporte y Carga</div>
    ${transporteHtml}
    <div style="margin-top:4px;"><strong>Peso Bruto Total:</strong> ${escapeHtml(guia.peso || '0')} kg &nbsp;|&nbsp; <strong>N° Bultos:</strong> ${escapeHtml(guia.num_bultos || 1)}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:40px;text-align:center;">#</th>
        <th style="width:90px;">Código</th>
        <th>Descripción del Bien</th>
        <th style="width:70px;text-align:center;">U.M.</th>
        <th style="width:90px;text-align:right;">Cantidad</th>
        <th style="width:90px;text-align:right;">Peso</th>
      </tr>
    </thead>
    <tbody>
      ${filasHtml || '<tr><td colspan="6" style="text-align:center;">Sin ítems</td></tr>'}
    </tbody>
  </table>

  ${guia.observacion ? `<div class="box" style="margin-top:12px;"><strong>Observaciones:</strong> ${escapeHtml(guia.observacion)}</div>` : ''}
  ${guia.motivo_anulacion ? `<div class="box" style="margin-top:12px;border-color:#e11d48;color:#be123c;"><strong>Motivo de Anulación:</strong> ${escapeHtml(guia.motivo_anulacion)}</div>` : ''}

  <script>
    window.onload = function() { window.print(); };
  </script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=900,height=720')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}
