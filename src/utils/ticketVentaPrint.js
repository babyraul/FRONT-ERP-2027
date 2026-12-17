import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import QRCode from 'qrcode'
import { Style, Section } from './ClasesImpresion.js'
import printBlob from './printBlob.js'
import {
  VALE,
  decimalAdjust,
  formatFechaPe,
  loadLogoByRUC,
  loadLogoSafe,
  calculateVueltoToDisplay,
  fetchContextoImpresion,
  mapVentaParaImpresion
} from './ventaPrintMapper.js'
import { useAuthStore } from '../store/useAuthStore.js'
import { toast } from './toast.js'

/**
 * Calcula la altura dinámica del ticket térmico (mm) según ítems y secciones.
 */
function calcularAlturaTicket(DetallesVenta, Venta) {
  let altura = 115
  if (Venta.Direccion) altura += 5
  if (Venta.DireccionSucursal) altura += 5
  if (Venta.OrdenCompra) altura += 5
  if (Venta.GuiaRemision) altura += 5
  if (Venta.Observacion) altura += 8

  for (const item of DetallesVenta) {
    const len = String(item.NombreProducto || '').length
    altura += Math.max(8, Math.ceil(len / 24) * 4.5 + 3)
  }

  altura += (Venta.Pagos?.length || 0) * 5
  if (Venta.IdTipoDocumentoSunat !== VALE) altura += 68 // QR + logo + pie SUNAT
  return Math.max(150, Math.ceil(altura + 15))
}

/**
 * Diseño original de Ticket Térmico (80mm / 58mm) portado de pCopiaErpAntiguo (Ticket.js).
 * @param {Array} DetallesVenta
 * @param {Object} Venta
 * @param {{ doPrint?: boolean, anchoMm?: number }} options
 */
export async function printTicket(DetallesVenta, Venta, options = {}) {
  const { doPrint = true, anchoMm = 80, extImg = 'png' } = options
  const permisos = { hideMontoVales: false }
  const config = { showDetailPayments: true, hideIgvGravadasEnVale: false }
  const hideIgvGravadas = Venta.IdTipoDocumentoSunat === VALE && config.hideIgvGravadasEnVale

  let extraInfo = null
  try {
    extraInfo = JSON.parse(window.localStorage.getItem('extraConf'))
  } catch {
    // Ignorar error de parseo en localStorage
  }
  const showExtraInfo = extraInfo ? extraInfo.showExtraInfo : false
  const showTwoDecimals = extraInfo ? extraInfo.showTwoDecimals : false
  const removeNoDocText = extraInfo ? extraInfo.removeNoDocText : false
  const hasRetencion = Number(Venta.retencion) > 0

  const DetalleVentaFormateado = DetallesVenta.map((producto) => {
    const cant = showTwoDecimals
      ? Number(decimalAdjust('floor', producto.Cantidad, -2))
      : Number(producto.Cantidad || 1)
    const precio = showTwoDecimals
      ? decimalAdjust('floor', producto.PrecioVenta, -2)
      : Number(producto.PrecioVenta || 0)
    return {
      ...producto,
      Cantidad: cant,
      NombreProductoUnidadPrecio: `${producto.NombreProducto} X S./ ${Number(precio).toFixed(2)}`,
      PrecioVenta: precio,
      Importe: decimalAdjust('round', producto.Importe, -2).toFixed(2),
      Descuento: producto.Descuento ? Number(producto.Descuento).toFixed(2) : '0.00',
      tipoUnidad: producto.Unidad ? producto.Unidad : ''
    }
  }).map((producto) => ({
    ...producto,
    NombreProductoUnidadSinPrecio: producto.NombreProductoUnidadPrecio.split('X S./')[0]
  }))

  Venta.descItems = DetalleVentaFormateado.map((d) => Number(d.Descuento || 0)).reduce((a, b) => a + b, 0)

  const alturaDinamica = calcularAlturaTicket(DetallesVenta, Venta)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [anchoMm, alturaDinamica]
  })

  const nombreArchivo = `${Venta.Serie || 'TKT'}-${Venta.NumeroComprobante || '00000001'}`
  const pageWidth = doc.internal.pageSize.getWidth()

  // Logo de la empresa emisora (local public/logos_empresas/<RUC>.<ext> + fallback remoto)
  const logo = await loadLogoByRUC(Venta.Ruc, 'logo', extImg)
  let topY = 2
  if (logo) {
    try {
      doc.addImage(logo, 'PNG', 25, 1, 30, 19)
      topY = 20
    } catch {
      topY = 3
    }
  }

  doc.setDrawColor(0, 0, 0)
  doc.line(4, topY, pageWidth - 4, topY)

  const EmpresaTittleStyle = new Style(9, 'bold', 1.15, 'center')
  const EmpresaTittleSection = new Section(doc, 10, topY + 1, EmpresaTittleStyle, pageWidth - 20)

  if (Venta.Ruc) {
    EmpresaTittleSection.write(Venta.Ruc, EmpresaTittleStyle)
  }
  EmpresaTittleSection.write(String(Venta.Empresa || 'MIFACTURAPERU').toUpperCase(), EmpresaTittleStyle)

  const EmpresaDataStyle = new Style(7, 'normal', 1.15, 'center')
  const EmpresaDataSection = new Section(
    doc,
    EmpresaTittleSection.x,
    EmpresaTittleSection.y + 0.5,
    EmpresaDataStyle,
    EmpresaTittleSection.width
  )
  if (Venta.Direccion) EmpresaDataSection.write(String(Venta.Direccion).toUpperCase())
  if (Venta.DireccionSucursal) {
    EmpresaDataSection.write(String(Venta.DireccionSucursal).toUpperCase())
  } else if (Venta.Sucursal) {
    EmpresaDataSection.write(String(Venta.Sucursal).toUpperCase())
  }
  if (Venta.TelefonoDos != 0 && Venta.TelefonoTres != 0) {
    EmpresaDataSection.write(`TELEFONOS: ${Venta.TelefonoDos} | ${Venta.TelefonoTres}`)
  } else if (Venta.TelefonoDos != 0 && Venta.TelefonoTres == 0) {
    EmpresaDataSection.write(`TELEFONO: ${Venta.TelefonoDos}`)
  } else if (Venta.TelefonoDos == 0 && Venta.TelefonoTres != 0) {
    EmpresaDataSection.write(`TELEFONO: ${Venta.TelefonoTres}`)
  }

  const afterEmpresaY = Math.max(EmpresaTittleSection.y, EmpresaDataSection.y) + 1
  doc.line(4, afterEmpresaY, pageWidth - 4, afterEmpresaY)

  /** Comprobante Info **/
  const ComprobanteStyle = new Style(10, 'bold', 1.15, 'center')
  const ComprobanteSection = new Section(doc, 10, afterEmpresaY + 1, ComprobanteStyle, pageWidth - 20)
  ComprobanteSection.write(String(Venta.TipoComprobante || '').toUpperCase())

  const ComprobanteSection2 = new Section(
    doc,
    10,
    ComprobanteSection.y + 0.5,
    ComprobanteStyle,
    ComprobanteSection.width
  )
  const guion = Venta.Serie === '' && Venta.NumeroComprobante === '' ? '' : ' - '
  ComprobanteSection2.write(
    `${String(Venta.Serie || '').toUpperCase()}${guion}${Venta.NumeroComprobante || ''}`
  )

  const afterComprobanteY = ComprobanteSection2.y + 1
  doc.setDrawColor(0, 0, 0)
  doc.line(4, afterComprobanteY, pageWidth - 4, afterComprobanteY)

  /** Cliente **/
  const negritaStyle = new Style(8, 'bold', 1.1)
  const newLineStyle = new Style(4, 'bold')
  const clienteStyle = new Style(8, 'normal', 1.1)
  const clienteSection = new Section(
    doc,
    4,
    afterComprobanteY + 1.5,
    clienteStyle,
    pageWidth - 6
  )

  if (Venta.NombreCaja) {
    clienteSection.write(`CAJA - ${String(Venta.NombreCaja).toUpperCase()}`)
  }
  clienteSection.write(`FECHA DE EMISIÓN: ${formatFechaPe(Venta.FechaEmision, 'DD-MM-YYYY HH:mm')}`)
  clienteSection.write(' ', newLineStyle)
  clienteSection.write(`RAZÓN SOCIAL: ${Venta.RazonSocial}`, negritaStyle)
  clienteSection.write(' ', newLineStyle)
  clienteSection.write(`NRO. DOC.: ${Venta.NroTipoDocumento}`, negritaStyle)

  if (Venta.GuiaRemision) {
    const grText = typeof Venta.GuiaRemision === 'object'
      ? `${Venta.GuiaRemision.SerieGR || ''}-${Venta.GuiaRemision.NumeroComprobanteGR || ''}`
      : Venta.GuiaRemision
    clienteSection.write(`GUIA DE REMISIÓN REMITENTE: ${grText}`)
  }
  if (Venta.OrdenCompra) {
    clienteSection.write(`ORDEN DE COMPRA: ${Venta.OrdenCompra}`)
  }
  if (Venta.Celular) {
    clienteSection.write(' ', newLineStyle)
    clienteSection.write(`N° CEL: ${Venta.Celular}`)
  }
  if (Venta.ClienteDireccion) {
    clienteSection.write(' ', newLineStyle)
    clienteSection.write(`DIRECCIÓN: ${Venta.ClienteDireccion}`)
  }

  doc.setDrawColor(0, 0, 0)
  doc.line(4, clienteSection.y - 1, pageWidth - 4, clienteSection.y - 1)
  doc.line(4, clienteSection.y + 4.5, pageWidth - 4, clienteSection.y + 4.5)

  const scale = anchoMm / 80
  const tableConfig =
    Venta.IdTipoDocumentoSunat !== VALE || !permisos.hideMontoVales
      ? {
        body: DetalleVentaFormateado,
        bodyStyles: { fontSize: 8.5, fontStyle: 'normal', cellPadding: 1 },
        headStyles: { fontSize: 6.9, fontStyle: 'bold', cellPadding: 1 },
        startY: clienteSection.y - 2,
        showHead: 'firstPage',
        margin: { right: 3, left: 3 },
        rowPageBreak: 'avoid',
        columnStyles: {
          NombreProductoUnidadPrecio: { cellWidth: 32 * scale, fontSize: 8 },
          Cantidad: { cellWidth: 9 * scale, fontSize: 8, halign: 'right' },
          Unidad: { cellWidth: 9 * scale, fontSize: 5.5, halign: 'center' },
          Descuento: { cellWidth: 10 * scale, halign: 'right', fontSize: 7.5 },
          Importe: { cellWidth: 13 * scale, halign: 'right', fontSize: 8 }
        },
        styles: { overflow: 'linebreak', halign: 'left' },
        columns: [
          { header: 'PROD', dataKey: 'NombreProductoUnidadPrecio' },
          { header: 'CANT', dataKey: 'Cantidad' },
          { header: 'UNIDAD', dataKey: 'Unidad' },
          { header: 'DESC', dataKey: 'Descuento' },
          { header: 'TOTAL', dataKey: 'Importe' }
        ],
        theme: 'plain'
      }
      : {
        body: DetalleVentaFormateado,
        bodyStyles: { fontSize: 9, fontStyle: 'normal', cellPadding: 1 },
        headStyles: { fontSize: 6.9, fontStyle: 'bold', cellPadding: 1 },
        startY: clienteSection.y - 2,
        showHead: 'firstPage',
        margin: { right: 3, left: 3 },
        rowPageBreak: 'avoid',
        columnStyles: {
          NombreProductoUnidadSinPrecio: { cellWidth: 46 * scale, fontSize: 8 },
          Cantidad: { cellWidth: 14 * scale, fontSize: 8, halign: 'right' }
        },
        styles: { overflow: 'linebreak', halign: 'left' },
        columns: [
          { header: 'PROD', dataKey: 'NombreProductoUnidadSinPrecio' },
          { header: 'CANT', dataKey: 'Cantidad' }
        ],
        theme: 'plain'
      }

  autoTable(doc, tableConfig)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'italic')

  const finalTable = (doc.lastAutoTable?.finalY || clienteSection.y + 12) - 1
  doc.setDrawColor(0, 0, 0)
  doc.line(4, finalTable, pageWidth - 4, finalTable)

  const totalesStyle = new Style(10, 'bold', 1.15, 'right')
  const totalesTittleSection = new Section(doc, 21 * scale, 0, totalesStyle, 27 * scale)
  totalesTittleSection.paddingY = 0.5

  let totalesTitle = [`TOTAL:  ${Venta.Simbolo}`]
  if (Venta.Redondeo > 0 && showExtraInfo) totalesTitle.push(`REDONDEO:  ${Venta.Simbolo}`)
  if (Venta.DescuentoTotal > 0) totalesTitle.push(`DESCUENTO:  ${Venta.Simbolo}`)
  if (showExtraInfo) totalesTitle.push(`T.PAGAR:  ${Venta.Simbolo}`)
  if (hasRetencion) totalesTitle.push(`IMP. NETO:  ${Venta.Simbolo}`)

  const ImpuestosTitle = []
  if (Venta.descItems > 0) ImpuestosTitle.push(`T. DESC.:  ${Venta.Simbolo}`)
  if (Venta.Exoneradas > 0) ImpuestosTitle.push(`EXO:  ${Venta.Simbolo}`)
  if (Venta.Inafectas > 0) ImpuestosTitle.push(`INA:  ${Venta.Simbolo}`)
  if (Venta.Gratuitas > 0) ImpuestosTitle.push(`GRATUITO:  ${Venta.Simbolo}`)
  if (Venta.Gravadas > 0 && !hideIgvGravadas) ImpuestosTitle.push(`GRAVADO:  ${Venta.Simbolo}`)
  if (Venta.IGV > 0 && !hideIgvGravadas) ImpuestosTitle.push(`IGV:  ${Venta.Simbolo}`)
  if (Venta.ICBPER > 0) ImpuestosTitle.push(`ICBPER:  ${Venta.Simbolo}`)
  if (Venta.ISC > 0) ImpuestosTitle.push(`ISC:  ${Venta.Simbolo}`)
  if (Venta.IVAP > 0) ImpuestosTitle.push(`IVAP:  ${Venta.Simbolo}`)

  totalesTitle = [...ImpuestosTitle, ...totalesTitle]
  totalesTittleSection.y = finalTable + 1

  if (Venta.IdTipoDocumentoSunat !== VALE || !permisos.hideMontoVales) {
    totalesTittleSection.write(totalesTitle)
  }

  const totalesMontoSection = new Section(doc, 50 * scale, 50, totalesStyle, 23 * scale)
  const gravadas = Venta.Gravadas.toFixed(2)
  const exoneradas = String(decimalAdjust('floor', Venta.Exoneradas, -2))
  const inafectas = String(decimalAdjust('floor', Venta.Inafectas, -2))
  const gratuitas = String(decimalAdjust('floor', Venta.Gratuitas, -2))
  const igv = Venta.IGV.toFixed(2)
  const icbper = String(decimalAdjust('floor', Venta.ICBPER, -2))
  const isc = String(decimalAdjust('floor', Venta.ISC, -2))
  const ivap = String(decimalAdjust('floor', Venta.IVAP, -2))
  const total = String(Number(decimalAdjust('round', Venta.Total, -2)).toFixed(2))
  const Redondeo = `${decimalAdjust('floor', Venta.Redondeo, -2)}`
  const TotalRedondeo = String(decimalAdjust('floor', Venta.TotalRedondeo, -2))
  const descItems = String(decimalAdjust('floor', Venta.descItems, -2))
  const _impNeto = Venta.Total - Venta.Total * (Venta.retencion / 100)
  const importeNeto = String(decimalAdjust('floor', _impNeto, -2))
  const vuelto = calculateVueltoToDisplay(Venta)
  const descuento = String(Venta.DescuentoTotal)

  let totales = [`${total}`]
  if (Venta.Redondeo > 0 && showExtraInfo) totales.push(Redondeo)
  if (Venta.DescuentoTotal > 0) totales.push(descuento)
  if (showExtraInfo) totales.push(TotalRedondeo)
  if (hasRetencion) totales.push(importeNeto)

  const Impuestos = []
  if (Venta.descItems > 0) Impuestos.push(descItems)
  if (Venta.Exoneradas > 0) Impuestos.push(exoneradas)
  if (Venta.Inafectas > 0) Impuestos.push(inafectas)
  if (Venta.Gratuitas > 0) Impuestos.push(gratuitas)
  if (Venta.Gravadas > 0 && !hideIgvGravadas) Impuestos.push(gravadas)
  if (Venta.IGV > 0 && !hideIgvGravadas) Impuestos.push(igv)
  if (Venta.ICBPER > 0) Impuestos.push(icbper)
  if (Venta.ISC > 0) Impuestos.push(isc)
  if (Venta.IVAP > 0) Impuestos.push(ivap)

  totales = [...Impuestos, ...totales]
  totalesMontoSection.y = finalTable + 1

  if (Venta.IdTipoDocumentoSunat !== VALE || !permisos.hideMontoVales) {
    totalesMontoSection.write(totales)
  }

  const LetrasStyle = new Style(7, 'normal', 1)
  const LetrasSection = new Section(doc, 4, totalesMontoSection.y + 1, LetrasStyle, pageWidth - 8)

  if (Venta.Letras) {
    LetrasSection.write(`SON: ${Venta.Letras}`)
  }
  LetrasSection.write(`MODALIDAD DE PAGO: ${Venta.IdModalidadPago}`)

  if (config.showDetailPayments && Venta.Pagos?.length > 0) {
    const pagosString = Venta.Pagos.map((p) => {
      const m = Number(p.monto || p.Monto || 0).toFixed(2)
      const tp = p.metodo_nombre || p.metodo || p.TipoPago || 'Pago'
      return `${tp} - S/ ${m}`
    }).join('\n')
    LetrasSection.write(`METODO(S) DE PAGO:\n${pagosString}`)
  }
  if (Number(vuelto) > 0) {
    LetrasSection.write(`VUELTO: S/ ${vuelto}`)
  }
  if (Venta.IdModalidadPago === 'CRÉDITO' || Venta.IdModalidadPago === 'CREDITO') {
    if (Venta.CantidadDiasCredito) LetrasSection.write(`CANTIDAD DE DÍAS: ${Venta.CantidadDiasCredito}`)
    if (Venta.FechaPago) LetrasSection.write(`FECHA DE PAGO: ${Venta.FechaPago}`)
  }

  doc.setDrawColor(0, 0, 0)
  doc.line(4, totalesMontoSection.y - 1, pageWidth - 4, totalesMontoSection.y - 1)

  const AliasSection = new Section(
    doc,
    5,
    LetrasSection.y + 1,
    new Style(9, 'bold', 1),
    pageWidth - 10
  )
  doc.setDrawColor(0, 0, 0)
  doc.line(4, LetrasSection.y, pageWidth - 4, LetrasSection.y)

  const obsFull =
    (Venta.Observacion ? Venta.Observacion : '') +
    (hasRetencion ? `-RETENCIÓN EN CUOTAS DEL ${Venta.retencion} %` : '')

  if (Venta.Alias || obsFull) {
    AliasSection.write(
      `${Venta.Alias ? `ALIAS/PLACA: ${String(Venta.Alias).toUpperCase()}` : ''} \n${obsFull ? `OBS: ${obsFull.toUpperCase()}` : ''}`
    )
  }

  let finalTicket = AliasSection.y + 1.5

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
      const imgQR = await QRCode.toDataURL(qrPayload, { width: 150, margin: 1 })
      doc.addImage(imgQR, 'PNG', 4, AliasSection.y + 1, 32, 32)
    } catch {
      // Continuar sin QR si falla generación
    }

    const logoMFP = await loadLogoSafe('/images/mifacturaperu.png')
    if (logoMFP) {
      try {
        doc.addImage(logoMFP, 'PNG', pageWidth - 33, AliasSection.y + 7, 29, 20)
      } catch {
        // Ignorar si el logo auxiliar no carga
      }
    }

    const footerDescY = AliasSection.y + 37
    const FirmaStyle = new Style(6, 'normal', 1, 'center')
    const FirmaSection = new Section(doc, 5, footerDescY, FirmaStyle, pageWidth - 10)
    const FirmaSection1 = new Section(doc, 5, footerDescY + 5, FirmaStyle, pageWidth - 10)
    const FirmaSection2 = new Section(doc, 5, footerDescY + 8, FirmaStyle, pageWidth - 10)
    const FirmaSection3 = new Section(doc, 5, footerDescY + 11, FirmaStyle, pageWidth - 10)
    const firmaMtoSunat = new Style(6, 'bold', 2, 'center')
    const FirmaSection4 = new Section(doc, 5, footerDescY + 15, firmaMtoSunat, pageWidth - 10)

    FirmaSection.write(`REPRESENTACIÓN IMPRESA DE LA ${String(Venta.TipoComprobante || '').toUpperCase()}.`)
    FirmaSection1.write('PARA CONSULTAR EL DOCUMENTO VISITA')
    FirmaSection3.write('WWW.MIFACTURAPERU.COM')
    FirmaSection2.write('AUTORIZADO MEDIANTE R.S. Nº 155-2017-SUNAT')
    if (Venta.IdModalidadPago !== 'ES UNA PREVENTA') {
      FirmaSection4.write(
        `ENCUENTRAME EN SUNAT CON EL MONTO: ${String(Number(decimalAdjust('round', Venta.Total, -2)).toFixed(2))}`
      )
    }
  }

  if (Venta.IdTipoDocumentoSunat === VALE && !removeNoDocText) {
    const NoValidoStyle = new Style(9, 'bold', 1, 'center')
    const NoValidoSection = new Section(doc, 5, finalTicket, NoValidoStyle, pageWidth - 10)
    NoValidoSection.write('NO ES UN COMPROBANTE DE PAGO')
  }

  if (doPrint) {
    doc.autoPrint()
    printBlob(doc.output('bloburl'))
  } else {
    doc.save(`${nombreArchivo}.pdf`)
  }

  return doc
}

/**
 * Wrapper compatible con Pagar.jsx, Ventas.jsx, Facturacion.jsx y Vales.jsx.
 */
export async function printTicketVenta(dataVenta, options = {}) {
  if (!dataVenta) return null
  try {
    const authUser = useAuthStore.getState()?.user || null
    let { empresaInfo, sucursalInfo, turnoInfo } = options
    if (!empresaInfo || !sucursalInfo || !turnoInfo) {
      const ctx = await fetchContextoImpresion(authUser)
      empresaInfo = empresaInfo || ctx.empresaInfo
      sucursalInfo = sucursalInfo || ctx.sucursalInfo
      turnoInfo = turnoInfo || ctx.turnoInfo
    }
    const { DetallesVenta, Venta } = mapVentaParaImpresion(
      dataVenta,
      authUser,
      empresaInfo,
      sucursalInfo,
      turnoInfo
    )
    return await printTicket(DetallesVenta, Venta, options)
  } catch (err) {
    console.error('Error al generar Ticket PDF:', err)
    toast.error('Error al imprimir ticket', 'No se pudo generar el documento PDF del ticket.')
    return null
  }
}

export default printTicketVenta
