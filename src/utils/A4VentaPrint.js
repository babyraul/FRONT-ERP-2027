import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import QRCode from 'qrcode'
import { Style, Section, DynamicSection } from './ClasesImpresion.js'
import printBlob from './printBlob.js'
import {
  VALE,
  decimalAdjust,
  formatFechaPe,
  loadLogoSafe,
  mapVentaParaImpresion
} from './ventaPrintMapper.js'
import { useAuthStore } from '../store/useAuthStore.js'
import { toast } from './toast.js'

/**
 * Diseño original A4 corporativo portado de pCopiaErpAntiguo (A4.js -> crearDocPdfV2).
 * @param {Array} DetallesVenta
 * @param {Object} Venta
 * @param {{ doPrint?: boolean, cuentasBancarias?: Array }} options
 */
export async function crearDocPdfV2(DetallesVenta, Venta, options = {}) {
  const { doPrint = true, cuentasBancarias = [] } = options

  let extraConf = null
  try {
    extraConf = JSON.parse(window.localStorage.getItem('extraConf'))
  } catch {
    extraConf = null
  }
  const showExtraInfo = extraConf ? extraConf.showExtraInfo : false
  const showTwoDecimals = extraConf ? extraConf.showTwoDecimals : false
  const hasRetencion = Number(Venta.retencion) > 0

  const DetalleVentaFormateado = DetallesVenta.map((producto, idx) => ({
    ...producto,
    Indice: producto.Indice || idx + 1,
    Cantidad: showTwoDecimals
      ? Number(decimalAdjust('floor', producto.Cantidad, -2))
      : Number(producto.Cantidad || 1),
    PrecioVenta: showTwoDecimals
      ? Number(decimalAdjust('floor', producto.PrecioVenta, -2))
      : Number(producto.PrecioVenta || 0).toFixed(2),
    Importe: decimalAdjust('round', producto.Importe, -2).toFixed(2),
    Descuento: Number(producto.Descuento || 0).toFixed(2)
  }))

  Venta.descItems = DetalleVentaFormateado.map((d) => Number(d.Descuento || 0)).reduce((a, b) => a + b, 0)

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  })

  const pageHeight = doc.internal.pageSize.getHeight()
  const pageWidth = doc.internal.pageSize.getWidth()
  const nombreArchivo = `${Venta.Serie || 'COMP'}-${Venta.NumeroComprobante || '00000001'}`

  const logo = await loadLogoSafe(Venta.LogoUrl)
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', 10, 10, 30, 13)
    } catch {
      // Continuar sin logo si no es compatible
    }
  }

  const EmpresaTittleStyle = new Style(12, 'bold', 1.5)
  const EmpresaTittleSection = new Section(doc, 44, 8, EmpresaTittleStyle, 100)
  doc.setFont('helvetica', 'bold')
  EmpresaTittleSection.write(String(Venta.Empresa || 'MIFACTURAPERU').toUpperCase())
  doc.setFont('helvetica', 'normal')

  const EmpresaDataStyle = new Style(8, 'normal', 1.5)
  const EmpresaDataSection = new Section(
    doc,
    EmpresaTittleSection.x,
    EmpresaTittleSection.endY + 4,
    EmpresaDataStyle,
    EmpresaTittleSection.width
  )

  if (Venta.Direccion) EmpresaDataSection.write(String(Venta.Direccion).toUpperCase())
  if (Venta.DireccionSucursal) {
    EmpresaDataSection.write(`Sucursal ${Venta.Sucursal || ''}: ${Venta.DireccionSucursal}`)
  } else if (Venta.Sucursal) {
    EmpresaDataSection.write(`Sucursal: ${Venta.Sucursal}`)
  }
  if (Venta.TelefonoDos && Venta.TelefonoTres) {
    EmpresaDataSection.write(`Teléfonos: ${Venta.TelefonoDos} | ${Venta.TelefonoTres}`)
  } else if (Venta.TelefonoDos) {
    EmpresaDataSection.write(`Teléfono: ${Venta.TelefonoDos}`)
  } else if (Venta.TelefonoTres) {
    EmpresaDataSection.write(`Teléfono: ${Venta.TelefonoTres}`)
  }

  const ComprobanteStyle = new Style(10, 'bold', 1.5, 'center')
  const ComprobanteStyleRUC = new Style(14, 'bold', 1.2, 'center')
  const ComprobanteSection = new Section(doc, 143, 8, ComprobanteStyle, 60, null, 2)

  doc.setFont('helvetica', 'bold')
  if (Venta.Ruc) {
    ComprobanteSection.write(`R.U.C. ${String(Venta.Ruc).toUpperCase()}`, ComprobanteStyleRUC)
  }
  doc.setFont('helvetica', 'normal')
  ComprobanteSection.write([
    String(Venta.TipoComprobante || '').toUpperCase(),
    `${String(Venta.Serie || '').toUpperCase()} - ${Venta.NumeroComprobante || ''}`
  ])

  const baseHeaderEndY = Math.max(EmpresaDataSection.endY, ComprobanteSection.endY)
  const Linea1Style = new Style(8, 'bold', 1.5)
  const Linea1Section = new DynamicSection(doc, 10, baseHeaderEndY + 2, Linea1Style, 195)
  Linea1Section.drawLine(0, 0)

  const NCComprobanteStyle = new Style(6, 'bold', 1.5, 'center')
  const NCComprobanteData = []
  if (Venta.Motivo) NCComprobanteData.push(Venta.Motivo)
  if (Venta.ComprobanteModificado) NCComprobanteData.push(Venta.ComprobanteModificado)
  if (NCComprobanteData.length > 0) {
    ComprobanteSection.write(NCComprobanteData, NCComprobanteStyle)
  }
  ComprobanteSection.drawBox(3)

  // DATOS DE ORDEN DE COMPRA / GUIA / FECHA
  const ordenStyle = new Style(10, 'bold', 1.5)
  const ordenSection = new Section(doc, 10, baseHeaderEndY + 4, ordenStyle, null)
  doc.setFont('helvetica', 'bold')
  if (Venta.OrdenCompra) {
    ordenSection.write(`NUMERO ORDEN : ${String(Venta.OrdenCompra).toUpperCase()}`)
  }
  doc.setFont('helvetica', 'normal')

  const guiaStyle = new Style(10, 'bold', 1.5)
  const guiaSection = new Section(doc, 80, baseHeaderEndY + 4, guiaStyle, null)
  doc.setFont('helvetica', 'bold')
  if (Venta.GuiaRemision) {
    const grText = typeof Venta.GuiaRemision === 'object'
      ? `${Venta.GuiaRemision.SerieGR || ''}-${Venta.GuiaRemision.NumeroComprobanteGR || ''}`
      : Venta.GuiaRemision
    guiaSection.write(`NUMERO GUIA : ${grText}`)
  }
  doc.setFont('helvetica', 'normal')

  const fechaStyle = new Style(10, 'bold', 1.5, 'center')
  const fechaSection = new Section(doc, 173, baseHeaderEndY + 4, fechaStyle, null)
  doc.setFont('helvetica', 'bold')
  fechaSection.write(`FECHA DE EMISION : ${formatFechaPe(Venta.FechaEmision, 'DD-MM-YYYY')}`)
  doc.setFont('helvetica', 'normal')

  const clienteStyle = new Style(8, 'normal', 1.5)
  const clienteSection = new Section(doc, 10, baseHeaderEndY + 9, clienteStyle, 127, null, 2)

  clienteSection.write(`${'CLIENTE'.padEnd(21, ' ')}: ${Venta.RazonSocial}`)
  if (Venta.CodigoDocumentoCliente === 6) {
    clienteSection.write(`${'RUC'.padEnd(24, ' ')}: ${Venta.NroTipoDocumento}`)
  } else if (Venta.CodigoDocumentoCliente === 1) {
    clienteSection.write(`${'DNI'.padEnd(26, ' ')}: ${Venta.NroTipoDocumento}`)
  } else {
    clienteSection.write(`${'NRO. DOC.'.padEnd(20, ' ')}: ${Venta.NroTipoDocumento}`)
  }
  if (Venta.Celular) {
    clienteSection.write(`${'N° CELULAR'.padEnd(17, ' ')}: ${Venta.Celular}`)
  }
  if (Venta.ClienteDireccion) {
    clienteSection.write(`${'DIRECCIÓN'.padEnd(18, ' ')}: ${Venta.ClienteDireccion}`)
  }
  if (Venta.aliasPlaca) {
    clienteSection.write(`${'ALIAS/PLACA'.padEnd(17, ' ')}: ${Venta.aliasPlaca}`)
  }
  if (Venta.GuiaRemision) {
    const grText = typeof Venta.GuiaRemision === 'object'
      ? `${Venta.GuiaRemision.SerieGR || ''}-${Venta.GuiaRemision.NumeroComprobanteGR || ''}`
      : Venta.GuiaRemision
    clienteSection.write(`GUIA DE REMISIÓN REMITENTE: ${grText}`)
  }
  if (Venta.OrdenCompra) {
    clienteSection.write(`ORDEN DE COMPRA     : ${Venta.OrdenCompra}`)
  }
  clienteSection.write('')
  clienteSection.drawBox(3)

  // PAGOS
  const pagoStyle = new Style(8, 'bold', 1.5, 'center')
  const pagoSection = new Section(doc, 143, baseHeaderEndY + 9, pagoStyle, 60, null, 4)

  pagoSection.write(`TIPO MONEDA : ${Venta.Abreviatura}`, clienteStyle)
  pagoSection.write(`CONDICION DE PAGO :   ${Venta.IdModalidadPago}`, clienteStyle)
  if (Venta.IdModalidadPago === 'CREDITO' || Venta.IdModalidadPago === 'CRÉDITO') {
    pagoSection.write(`CANTIDAD DE DIAS:  ${Venta.CantidadDiasCredito}`, clienteStyle)
  } else {
    pagoSection.write(' ', clienteStyle)
  }
  pagoSection.drawBox(3)

  const linea2Y = Math.max(clienteSection.endY, pagoSection.endY) + 2
  const Linea2Style = new Style(8, 'bold', 1.5)
  const Linea2Section = new DynamicSection(doc, 10, linea2Y, Linea2Style, pageWidth - 20)
  Linea2Section.drawLine(0, 0)

  // TABLA
  doc.setFontSize(8)
  autoTable(doc, {
    body: DetalleVentaFormateado,
    bodyStyles: { fontSize: 7 },
    headStyles: { fontSize: 7, fontStyle: 'bold' },
    startY: linea2Y + 3,
    margin: { right: 10, left: 10, bottom: 10 },
    columnStyles: {
      NombreProducto: { cellWidth: 60, halign: 'left' },
      PrecioVenta: { halign: 'right' },
      Descuento: { halign: 'right' },
      Importe: { halign: 'right' }
    },
    styles: {
      overflow: 'linebreak',
      lineWidth: 0.1,
      tableWidth: 'auto',
      cellWidth: 'auto',
      halign: 'center'
    },
    rowPageBreak: 'avoid',
    columns: [
      { header: 'ITEM', dataKey: 'Indice' },
      { header: 'CÓDIGO', dataKey: 'Codigo' },
      { header: 'DESCRIPCIÓN', dataKey: 'NombreProducto' },
      { header: 'CANTIDAD', dataKey: 'Cantidad' },
      { header: 'MEDIDA', dataKey: 'Unidad' },
      { header: 'PRECIO', dataKey: 'PrecioVenta' },
      { header: 'DESCUENTO', dataKey: 'Descuento' },
      { header: 'IMPORTE', dataKey: 'Importe' }
    ],
    theme: 'plain'
  })

  if (Venta.IdTipoDocumentoSunat !== VALE) {
    try {
      const qrPayload = [
        Venta.Ruc || '00000000000',
        Venta.CodigoTipoComprobante || '03',
        Venta.Serie || 'B001',
        Venta.NumeroComprobante || '00000001',
        Number(Venta.IGV || 0).toFixed(2),
        Number(Venta.Total || 0).toFixed(2),
        formatFechaPe(Venta.FechaEmision, 'DD-MM-YYYY'),
        Venta.CodigoDocumentoCliente || '1',
        Venta.NroTipoDocumento || '99999999',
        ''
      ].join('|')
      const QR = await QRCode.toDataURL(qrPayload, { width: 140, margin: 1 })
      doc.addImage(QR, 'PNG', 10, pageHeight - 60, 35, 35)
    } catch {
      // Continuar sin QR si falla generación
    }
  }

  // Números de cuentas
  const numcuenStyle = new Style(6, 'normal')
  const cuentStyle = new Style(10, 'normal')
  const CuentasSection = new Section(doc, 105, 270, cuentStyle, 100, null, 3)

  let cuentasBancariasEmpresa = ''
  if (cuentasBancarias.length) {
    cuentasBancariasEmpresa = cuentasBancarias.map(
      (x) => `${x.Banco} ${x.Moneda} NRO.CTA: ${x.NumeroCTA} CCI: ${x.CCI}`
    )
  }
  doc.setFont('helvetica', 'normal')
  CuentasSection.write(cuentasBancariasEmpresa || ' ', numcuenStyle)
  CuentasSection.drawBox(3)

  // LINEA DE SEPARACION 3
  const Linea3Style = new Style(8, 'bold', 1.5)
  const Linea3Section = new DynamicSection(doc, 10, 268, Linea3Style, 195)
  Linea3Section.drawLine(0, 0)

  // OBSERVACIONES
  const ObservacionesStyle = new Style(10, 'normal')
  const ObservacionesSection = new Section(doc, 10, 248, ObservacionesStyle, 195, null, 8)
  Venta.Observacion =
    (Venta.Observacion ? Venta.Observacion : '') +
    (hasRetencion ? `-RETENCIÓN EN CUOTAS DEL ${Venta.retencion} %` : '')

  doc.setFont('helvetica', 'bold')
  ObservacionesSection.write(`OBSERVACIONES : ${String(Venta.Observacion || '').toUpperCase()}`)
  doc.setFont('helvetica', 'normal')
  ObservacionesSection.drawBox(3)

  // LETRAS / CONDICIÓN
  const LetrasStyle = new Style(8, 'normal')
  const LetrasSection = new Section(doc, 44, 244, LetrasStyle)
  let letras = ''
  if (Venta.Letras) {
    letras = `SON: ${Venta.Letras}`
    if (Venta.IdModalidadPago === 'CRÉDITO' || Venta.IdModalidadPago === 'CREDITO') {
      letras += `\nCANTIDAD DE DÍAS: ${Venta.CantidadDiasCredito}\nFECHA DE PAGO: ${Venta.FechaPago}`
    }
    if (Venta.PlazoEntrega) {
      letras += `\nPLAZO ENTREGA: ${formatFechaPe(Venta.PlazoEntrega, 'DD-MM-YYYY')}`
    }
  }
  if (letras) {
    LetrasSection.write(letras, LetrasStyle)
  }

  // TOTALES
  const totalesStyle = new Style(10, 'bold', 1.15, 'right')
  const totalesTittleSection = new Section(doc, 150, 235, totalesStyle, 40)

  let totalesTitle = [`TOTAL:  ${Venta.Simbolo}`]
  if (Venta.Redondeo > 0 && showExtraInfo) totalesTitle.push(`REDONDEO:  ${Venta.Simbolo}`)
  if (Venta.DescuentoTotal > 0) totalesTitle.push(`DESCUENTO:  ${Venta.Simbolo}`)
  if (Venta.Vuelto > 0) totalesTitle.push(`VUELTO:  ${Venta.Simbolo}`)
  if (showExtraInfo) totalesTitle.push(`T.PAGAR:  ${Venta.Simbolo}`)
  if (hasRetencion) totalesTitle.push(`IMP. NETO: ${Venta.Simbolo}`)

  const ImpuestosTitle = []
  if (Venta.descItems > 0) ImpuestosTitle.push(`TOTAL DESC.:  ${Venta.Simbolo}`)
  if (Venta.Gravadas > 0) ImpuestosTitle.push(`GRAVADO:  ${Venta.Simbolo}`)
  if (Venta.Exoneradas > 0) ImpuestosTitle.push(`EXONERADO:  ${Venta.Simbolo}`)
  if (Venta.Inafectas > 0) ImpuestosTitle.push(`INAFECTO:  ${Venta.Simbolo}`)
  if (Venta.Gratuitas > 0) ImpuestosTitle.push(`GRATUITO:  ${Venta.Simbolo}`)
  if (Venta.IGV > 0) ImpuestosTitle.push(`IGV:  ${Venta.Simbolo}`)
  if (Venta.ICBPER > 0) ImpuestosTitle.push(`ICBPER:  ${Venta.Simbolo}`)
  if (Venta.ISC > 0) ImpuestosTitle.push(`ISC:  ${Venta.Simbolo}`)
  if (Venta.IVAP > 0) ImpuestosTitle.push(`IVAP:  ${Venta.Simbolo}`)

  totalesTitle = [...ImpuestosTitle, ...totalesTitle]
  doc.setFont('helvetica', 'bold')
  totalesTittleSection.write(totalesTitle, totalesStyle)
  doc.setFont('helvetica', 'normal')

  const gravadas = Venta.Gravadas.toFixed(2)
  const exoneradas = String(decimalAdjust('floor', Venta.Exoneradas, -2))
  const inafectas = String(decimalAdjust('floor', Venta.Inafectas, -2))
  const gratuitas = String(decimalAdjust('floor', Venta.Gratuitas, -2))
  const igv = Venta.IGV.toFixed(2)
  const icbper = String(decimalAdjust('floor', Venta.ICBPER, -2))
  const isc = String(decimalAdjust('floor', Venta.ISC, -2))
  const ivap = String(decimalAdjust('floor', Venta.IVAP, -2))
  const total = String(Number(decimalAdjust('round', Venta.Total, -2)).toFixed(2))
  const Redondeo = String(decimalAdjust('floor', Venta.Redondeo, -2))
  const TotalRedondeo = String(decimalAdjust('floor', Venta.TotalRedondeo, -2))
  const descItems = String(decimalAdjust('floor', Venta.descItems, -2))
  const _impNeto = Venta.Total - Venta.Total * (Venta.retencion / 100)
  const importeNeto = String(decimalAdjust('floor', _impNeto, -2))
  const descuento = String(Venta.DescuentoTotal)

  const totalesMontoSection = new Section(doc, 165, 235, totalesStyle, 40)

  let totales = [`${total}`]
  if (Venta.Redondeo > 0 && showExtraInfo) totales.push(Redondeo)
  if (Venta.DescuentoTotal > 0) totales.push(descuento)
  if (Venta.Vuelto > 0) totales.push(Number(Venta.Vuelto).toFixed(2))
  if (showExtraInfo) totales.push(TotalRedondeo)
  if (hasRetencion) totales.push(importeNeto)

  const Impuestos = []
  if (Venta.descItems > 0) Impuestos.push(descItems)
  if (Venta.Gravadas > 0) Impuestos.push(gravadas)
  if (Venta.Exoneradas > 0) Impuestos.push(exoneradas)
  if (Venta.Inafectas > 0) Impuestos.push(inafectas)
  if (Venta.Gratuitas > 0) Impuestos.push(gratuitas)
  if (Venta.IGV > 0) Impuestos.push(igv)
  if (Venta.ICBPER > 0) Impuestos.push(icbper)
  if (Venta.ISC > 0) Impuestos.push(isc)
  if (Venta.IVAP > 0) Impuestos.push(ivap)

  totales = [...Impuestos, ...totales]
  doc.setFont('helvetica', 'bold')
  totalesMontoSection.write(totales, totalesStyle)
  doc.setFont('helvetica', 'normal')

  if (doPrint) {
    doc.autoPrint()
    printBlob(doc.output('bloburl'))
  } else {
    doc.save(`${nombreArchivo}.pdf`)
  }

  return doc
}

/**
 * Wrapper reutilizable para formato A4 PDF desde Pagar.jsx y demás vistas de pERP-2027.
 */
export async function printA4(dataVenta, options = {}) {
  if (!dataVenta) return null
  try {
    const authUser = useAuthStore.getState()?.user || null
    const { DetallesVenta, Venta } = mapVentaParaImpresion(dataVenta, authUser, options.empresaInfo)
    return await crearDocPdfV2(DetallesVenta, Venta, options)
  } catch (err) {
    console.error('Error al generar Comprobante A4 PDF:', err)
    toast.error('Error al imprimir A4', 'No se pudo generar el documento PDF en formato A4.')
    return null
  }
}

export const printVentaA4 = printA4
export default printA4
