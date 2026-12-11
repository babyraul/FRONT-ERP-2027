import { exportToExcel } from '../../../utils/exportExcel'

function abrirHtmlImpresion(html, titulo, isTicket = true) {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<title>${titulo}</title>
<style>
  @page { size: ${isTicket ? '80mm auto' : 'A4'}; margin: ${isTicket ? '0' : '12mm'}; }
  body {
    font-family: ${isTicket ? "'Courier New', monospace" : 'Arial, sans-serif'};
    font-size: ${isTicket ? '11px' : '12px'};
    color: #000;
    margin: 0;
    padding: ${isTicket ? '8px 6px' : '0'};
    ${isTicket ? 'width: 72mm; max-width: 72mm;' : ''}
  }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: bold; }
  .line { border-top: 1px dashed #000; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { padding: 3px 2px; text-align: left; }
  ${!isTicket ? 'th, td { border-bottom: 1px solid #cbd5e1; }' : ''}
</style>
</head>
<body>${html}</body>
</html>`)
  doc.close()

  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow.focus()
      iframe.contentWindow.print()
      setTimeout(() => document.body.removeChild(iframe), 1000)
    }, 200)
  }
}

export function imprimirTicketMovimiento({ movimiento, detalles = [], empresa = {}, configs = {} }) {
  const esNota = ['52', '53'].includes(movimiento.tipo_comprobante_id)
  const mostrarPrecios = !esNota || Boolean(configs.setPrices)
  const soloVenta = Boolean(configs.movAlmacenJustPrecioVenta)
  const esSalidaNota = movimiento.tipo_movimiento === 2 && Boolean(configs.showSalePriceOnNotaEgreso)

  const filas = detalles
    .map((d) => {
      const precio = esSalidaNota || soloVenta ? Number(d.precio_venta || 0) : Number(d.precio_costo || 0)
      return `<tr>
        <td>${d.producto_nombre || ''} ${d.presentacion_nombre ? `(${d.presentacion_nombre})` : ''}</td>
        <td class="right">${Number(d.cantidad || 0)}</td>
        ${mostrarPrecios ? `<td class="right">${precio.toFixed(2)}</td><td class="right">${Number(d.total || 0).toFixed(2)}</td>` : ''}
      </tr>`
    })
    .join('')

  const esTransferencia = Boolean(movimiento.id_almacen_origen)
  const html = `
    <div class="center bold">${empresa.razon_social || 'MOVIMIENTO DE ALMACÉN'}</div>
    <div class="center">${movimiento.almacen_nombre || ''}</div>
    <div class="line"></div>
    <div><span class="bold">Tipo:</span> ${esTransferencia ? 'TRANSFERENCIA' : movimiento.tipo_movimiento === 1 ? 'INGRESO' : 'SALIDA'}</div>
    <div><span class="bold">Doc:</span> ${movimiento.nro_documento_sunat || movimiento.numero || '-'}</div>
    <div><span class="bold">Fecha:</span> ${String(movimiento.fecha_movimiento || '').slice(0, 10)}</div>
    ${
      esTransferencia
        ? `<div><span class="bold">Origen:</span> ${movimiento.almacen_origen_nombre || '-'}</div><div><span class="bold">Destino:</span> ${movimiento.almacen_destino_nombre || movimiento.almacen_nombre || '-'}</div>`
        : `<div><span class="bold">Proveedor:</span> ${movimiento.proveedor_nombre || '-'}</div>`
    }
    <div class="line"></div>
    <table>
      <thead>
        <tr>
          <th>Producto</th>
          <th class="right">Cant</th>
          ${mostrarPrecios ? '<th class="right">P.U</th><th class="right">Tot</th>' : ''}
        </tr>
      </thead>
      <tbody>${filas}</tbody>
    </table>
    <div class="line"></div>
    ${mostrarPrecios ? `<div class="right bold">TOTAL: S/ ${Number(movimiento.total || 0).toFixed(2)}</div>` : ''}
  `
  abrirHtmlImpresion(html, `Ticket-${movimiento.numero || 'MA'}`, true)
}

export function imprimirPdfMovimiento({ movimiento, detalles = [], empresa = {} }) {
  const filas = detalles
    .map(
      (d) => `<tr>
      <td>${d.producto_nombre || ''} - ${d.presentacion_nombre || ''}</td>
      <td>${d.tipo_transaccion_nombre || d.id_tipo_transaccion}</td>
      <td>${d.codigo_lote || '-'}</td>
      <td class="right">${Number(d.cantidad || 0)}</td>
      <td class="right">${Number(d.precio_costo || 0).toFixed(2)}</td>
      <td class="right">${Number(d.total || 0).toFixed(2)}</td>
    </tr>`
    )
    .join('')

  const html = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div>
        <h2 style="margin:0;">${empresa.razon_social || 'REPORTE DE MOVIMIENTO DE ALMACÉN'}</h2>
        <div>Almacén: ${movimiento.almacen_nombre || '-'}</div>
      </div>
      <div class="right">
        <div class="bold">${movimiento.tipo_comprobante_desc || 'MOVIMIENTO'}</div>
        <div>${movimiento.nro_documento_sunat || movimiento.numero || '-'}</div>
        <div>Estado: ${movimiento.estado}</div>
      </div>
    </div>
    <div class="line"></div>
    ${
      movimiento.id_almacen_origen
        ? `<div><span class="bold">Ruta:</span> ${movimiento.almacen_origen_nombre || '-'} → ${movimiento.almacen_destino_nombre || movimiento.almacen_nombre || '-'}</div>`
        : `<div><span class="bold">Proveedor:</span> ${movimiento.proveedor_nombre || '-'} (${movimiento.proveedor_ruc || '-'})</div>`
    }
    <div><span class="bold">Fecha:</span> ${String(movimiento.fecha_movimiento || '').slice(0, 10)}</div>
    <div><span class="bold">Glosa:</span> ${movimiento.observacion || '-'}</div>
    <table>
      <thead>
        <tr>
          <th>Producto / Presentación</th>
          <th>Transacción</th>
          <th>Lote</th>
          <th class="right">Cantidad</th>
          <th class="right">P. Costo</th>
          <th class="right">Total</th>
        </tr>
      </thead>
      <tbody>${filas}</tbody>
    </table>
    <div class="right bold" style="margin-top:12px;font-size:14px;">TOTAL: S/ ${Number(movimiento.total || 0).toFixed(2)}</div>
  `
  abrirHtmlImpresion(html, `Movimiento-${movimiento.numero || 'A4'}`, false)
}

export function exportarExcelMovimientos(items = []) {
  const rows = items.map((m) => ({
    Estado: m.estado,
    Tipo: m.id_almacen_origen ? 'Transferencia' : m.tipo_movimiento === 1 ? 'Ingreso' : 'Salida',
    Codigo: m.numero || '',
    Fecha: String(m.fecha_movimiento || '').slice(0, 10),
    Numero_Doc: m.nro_documento_sunat || '-',
    Tipo_Doc: m.tipo_comprobante_desc || '',
    Proveedor_o_Ruta: m.id_almacen_origen
      ? `${m.almacen_origen_nombre || 'Origen'} -> ${m.almacen_destino_nombre || 'Destino'}`
      : m.proveedor_nombre || '',
    Total_Inafectas: Number(m.total_inafectos || 0).toFixed(2),
    Total_Exoneradas: Number(m.total_exoneradas || 0).toFixed(2),
    Total: Number(m.total || 0).toFixed(2),
    Tipo_Pago: m.tipo_pago_desc || '-',
    Descripcion: m.observacion || ''
  }))
  exportToExcel(rows, 'MovimientoAlmacen', 'Movimientos')
}
