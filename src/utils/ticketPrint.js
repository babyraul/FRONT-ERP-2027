/**
 * Utilidad para Generación e Impresión de Tickets Térmicos de 80mm para el módulo de Caja
 * usando el mismo diseño PDF térmico (jsPDF + autoTable + ClasesImpresion + printBlob)
 * que `ticketVentaPrint.js`.
 *
 * 1. Ticket de Movimiento de Caja (Ingreso / Egreso con firma)
 * 2. Ticket de Cierre de Caja / Arqueo (Totales Sistema vs Físico, Diferencias y Desglose)
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { Style, Section } from './ClasesImpresion.js'
import printBlob from './printBlob.js'
import {
  formatFechaPe,
  loadLogoByRUC,
  fetchContextoImpresion
} from './ventaPrintMapper.js'
import { useAuthStore } from '../store/useAuthStore.js'
import { toast } from './toast.js'

async function resolverContextoEmpresa(infoEmpresa = {}) {
  let empresaInfo = null
  let sucursalInfo = null

  try {
    const authUser = useAuthStore.getState().user
    const contexto = await fetchContextoImpresion(authUser)
    empresaInfo = contexto?.empresaInfo || null
    sucursalInfo = contexto?.sucursalInfo || null
  } catch {
    // Fallback a infoEmpresa si el contexto no está disponible
  }

  return {
    ruc: empresaInfo?.ruc || infoEmpresa.ruc || '',
    razonSocial:
      empresaInfo?.razon_social ||
      empresaInfo?.nombre ||
      infoEmpresa.razon_social ||
      'MIFACTURAPERU',
    direccion: empresaInfo?.direccion || infoEmpresa.direccion || '',
    direccionSucursal: sucursalInfo?.direccion || '',
    sucursal: sucursalInfo?.nombre || '',
    telefonoDos: sucursalInfo?.telefono || empresaInfo?.telefono || 0,
    telefonoTres: 0
  }
}

async function dibujarEncabezadoTicket(doc, ctx, titulo, subtitulo, extImg = 'png') {
  const pageWidth = doc.internal.pageSize.getWidth()
  const logo = await loadLogoByRUC(ctx.ruc, 'logo', extImg)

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

  const empresaTittleStyle = new Style(9, 'bold', 1.15, 'center')
  const empresaTittleSection = new Section(doc, 10, topY + 1, empresaTittleStyle, pageWidth - 20)

  if (ctx.ruc) {
    empresaTittleSection.write(ctx.ruc, empresaTittleStyle)
  }
  empresaTittleSection.write(String(ctx.razonSocial || 'MIFACTURAPERU').toUpperCase(), empresaTittleStyle)

  const empresaDataStyle = new Style(7, 'normal', 1.15, 'center')
  const empresaDataSection = new Section(
    doc,
    empresaTittleSection.x,
    empresaTittleSection.y + 0.5,
    empresaDataStyle,
    empresaTittleSection.width
  )
  if (ctx.direccion) empresaDataSection.write(String(ctx.direccion).toUpperCase())
  if (ctx.direccionSucursal) {
    empresaDataSection.write(String(ctx.direccionSucursal).toUpperCase())
  } else if (ctx.sucursal) {
    empresaDataSection.write(String(ctx.sucursal).toUpperCase())
  }
  if (ctx.telefonoDos && ctx.telefonoTres) {
    empresaDataSection.write(`TELEFONOS: ${ctx.telefonoDos} | ${ctx.telefonoTres}`)
  } else if (ctx.telefonoDos) {
    empresaDataSection.write(`TELEFONO: ${ctx.telefonoDos}`)
  } else if (ctx.telefonoTres) {
    empresaDataSection.write(`TELEFONO: ${ctx.telefonoTres}`)
  }

  const afterEmpresaY = Math.max(empresaTittleSection.y, empresaDataSection.y) + 1
  doc.line(4, afterEmpresaY, pageWidth - 4, afterEmpresaY)

  const comprobanteStyle = new Style(10, 'bold', 1.15, 'center')
  const comprobanteSection = new Section(doc, 10, afterEmpresaY + 1, comprobanteStyle, pageWidth - 20)
  comprobanteSection.write(String(titulo || '').toUpperCase())

  const comprobanteSection2 = new Section(
    doc,
    10,
    comprobanteSection.y + 0.5,
    comprobanteStyle,
    comprobanteSection.width
  )
  if (subtitulo) {
    comprobanteSection2.write(String(subtitulo).toUpperCase())
  }

  const afterComprobanteY = (subtitulo ? comprobanteSection2.y : comprobanteSection.y) + 1
  doc.setDrawColor(0, 0, 0)
  doc.line(4, afterComprobanteY, pageWidth - 4, afterComprobanteY)

  return afterComprobanteY
}

/**
 * 1. Imprime Ticket de Movimiento de Caja (Ingreso / Egreso)
 */
export async function imprimirTicketMovimiento(movimiento, infoEmpresa = {}, options = {}) {
  if (!movimiento) return null
  const { doPrint = true, anchoMm = 80, extImg = 'png' } = options

  try {
    const ctx = await resolverContextoEmpresa(infoEmpresa)
    const tipo = String(movimiento.tipo_movimiento || 'MOVIMIENTO').toUpperCase()
    const monto = Number(movimiento.monto_total ?? movimiento.monto ?? 0).toFixed(2)
    const concepto = String(movimiento.concepto || 'Sin concepto')
    const obs = String(movimiento.observacion || '').trim()
    const usuario = String(movimiento.usuario_nombre || 'Cajero')
    const caja = String(movimiento.identificador_caja || infoEmpresa.identificador_caja || 'CAJA')
    const fechaTexto = formatFechaPe(movimiento.created_at, 'DD-MM-YYYY HH:mm')

    const extraConcepto = Math.ceil(concepto.length / 36) * 4.5
    const extraObs = obs && obs !== 'Ninguna' ? Math.ceil(obs.length / 36) * 4.5 + 6 : 0
    const alturaDinamica = Math.max(145, Math.ceil(135 + extraConcepto + extraObs))

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [anchoMm, alturaDinamica]
    })
    const pageWidth = doc.internal.pageSize.getWidth()

    const afterHeaderY = await dibujarEncabezadoTicket(
      doc,
      ctx,
      'MOVIMIENTO DE CAJA',
      `[ ${tipo} ]`,
      extImg
    )

    const infoStyle = new Style(8, 'normal', 1.1)
    const boldStyle = new Style(8, 'bold', 1.1)
    const infoSection = new Section(doc, 4, afterHeaderY + 1.5, infoStyle, pageWidth - 8)
    infoSection.write(`CAJA - ${caja.toUpperCase()}`)
    infoSection.write(`FECHA: ${fechaTexto}`)
    infoSection.write(`USUARIO: ${usuario.toUpperCase()}`, boldStyle)

    const afterInfoY = infoSection.y + 1
    doc.setDrawColor(0, 0, 0)
    doc.line(4, afterInfoY, pageWidth - 4, afterInfoY)

    const detalleSection = new Section(doc, 4, afterInfoY + 1.5, infoStyle, pageWidth - 8)
    detalleSection.write('CONCEPTO:', boldStyle)
    detalleSection.write(concepto)

    if (obs && obs !== 'Ninguna') {
      detalleSection.write('OBSERVACIÓN:', boldStyle)
      detalleSection.write(obs)
    }

    const afterDetalleY = detalleSection.y + 1.5
    doc.setDrawColor(0, 0, 0)
    doc.line(4, afterDetalleY, pageWidth - 4, afterDetalleY)

    const totalStyle = new Style(10, 'bold', 1.15, 'right')
    const totalSection = new Section(doc, 4, afterDetalleY + 1.5, totalStyle, pageWidth - 8)
    totalSection.write(`TOTAL ${tipo}:  S/ ${monto}`)

    const afterTotalY = totalSection.y + 2
    doc.setDrawColor(0, 0, 0)
    doc.line(4, afterTotalY, pageWidth - 4, afterTotalY)

    const sigY = afterTotalY + 16
    doc.line(14, sigY, pageWidth - 14, sigY)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text('Firma Responsable / Cajero', pageWidth / 2, sigY + 3.5, { align: 'center' })

    doc.setFontSize(7)
    doc.text('Ticket de control interno de gaveta', pageWidth / 2, sigY + 9, { align: 'center' })

    if (doPrint) {
      printBlob(doc.output('bloburl'))
    }
    return doc
  } catch (err) {
    console.error('[ticketPrint] Error generando ticket de movimiento:', err)
    toast.error('Error al imprimir ticket', 'No se pudo generar el ticket del movimiento.')
    return null
  }
}

/**
 * 2. Imprime Ticket de Cierre de Caja / Arqueo (80mm)
 */
export async function imprimirTicketCierre(turno, infoEmpresa = {}, options = {}) {
  if (!turno) return null
  const { doPrint = true, anchoMm = 80, extImg = 'png' } = options

  try {
    const ctx = await resolverContextoEmpresa(infoEmpresa)
    const fechaApertura = turno.fecha_apertura
      ? formatFechaPe(turno.fecha_apertura, 'DD-MM-YYYY HH:mm')
      : '-'
    const fechaCierre = formatFechaPe(turno.fecha_cierre_f, 'DD-MM-YYYY HH:mm')
    const usuario = String(turno.usuario_nombre || 'Cajero')
    const caja = String(turno.identificador_caja || infoEmpresa.identificador_caja || 'CAJA')
    const montoAperturaGeneral = Number(turno.monto_apertura || 0)

    const totales = Array.isArray(turno.totales) ? turno.totales : []
    let totalSistema = 0
    let totalDeclarado = 0
    let totalDiferencia = 0

    const filasTabla = totales.map((t) => {
      const sistema = Number(t.monto_sistema || 0)
      const declarado = Number(t.monto_declarado || 0)
      const dif = Number(t.diferencia !== undefined ? t.diferencia : (declarado - sistema))

      totalSistema += sistema
      totalDeclarado += declarado
      totalDiferencia += dif

      return {
        metodo: String(t.metodo_pago_nombre || `Método ${t.metodo_pago_id}`).toUpperCase(),
        sistema: sistema.toFixed(2),
        declarado: declarado.toFixed(2),
        diferencia: `${dif >= 0 ? '+' : ''}${dif.toFixed(2)}`
      }
    })

    const obsTexto = String(turno.observacion || '').trim()
    const alturaDinamica = Math.max(
      175,
      Math.ceil(165 + filasTabla.length * 7 + (obsTexto ? 14 : 0))
    )

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [anchoMm, alturaDinamica]
    })
    const pageWidth = doc.internal.pageSize.getWidth()
    const scale = anchoMm / 80

    const afterHeaderY = await dibujarEncabezadoTicket(
      doc,
      ctx,
      'CIERRE DE TURNO Y ARQUEO',
      `CAJA - ${caja.toUpperCase()}`,
      extImg
    )

    const infoStyle = new Style(8, 'normal', 1.1)
    const boldStyle = new Style(8, 'bold', 1.1)
    const infoSection = new Section(doc, 4, afterHeaderY + 1.5, infoStyle, pageWidth - 8)
    infoSection.write(`CAJERO: ${usuario.toUpperCase()}`)
    infoSection.write(`APERTURA: ${fechaApertura}`)
    infoSection.write(`CIERRE: ${fechaCierre}`)
    infoSection.write(`FONDO INICIAL EFECTIVO: S/ ${montoAperturaGeneral.toFixed(2)}`, boldStyle)

    const afterInfoY = infoSection.y + 1
    doc.setDrawColor(0, 0, 0)
    doc.line(4, afterInfoY, pageWidth - 4, afterInfoY)

    const balanceTitleStyle = new Style(8.5, 'bold', 1.15, 'center')
    const balanceTitleSection = new Section(doc, 4, afterInfoY + 1, balanceTitleStyle, pageWidth - 8)
    balanceTitleSection.write('BALANCE POR MEDIO DE PAGO')

    const tableStartY = balanceTitleSection.y + 0.5
    doc.line(4, tableStartY, pageWidth - 4, tableStartY)

    if (filasTabla.length > 0) {
      autoTable(doc, {
        body: filasTabla,
        bodyStyles: { fontSize: 7.5, fontStyle: 'normal', cellPadding: 1 },
        headStyles: { fontSize: 7, fontStyle: 'bold', cellPadding: 1 },
        startY: tableStartY + 0.5,
        showHead: 'firstPage',
        margin: { left: 3, right: 3 },
        rowPageBreak: 'avoid',
        columnStyles: {
          metodo: { cellWidth: 27 * scale, fontSize: 7.5, fontStyle: 'bold' },
          sistema: { cellWidth: 15 * scale, fontSize: 7.5, halign: 'right' },
          declarado: { cellWidth: 15 * scale, fontSize: 7.5, halign: 'right' },
          diferencia: { cellWidth: 16 * scale, fontSize: 7.5, halign: 'right', fontStyle: 'bold' }
        },
        styles: { overflow: 'linebreak', halign: 'left' },
        columns: [
          { header: 'MÉTODO', dataKey: 'metodo' },
          { header: 'SIST.', dataKey: 'sistema' },
          { header: 'DECL.', dataKey: 'declarado' },
          { header: 'DIF.', dataKey: 'diferencia' }
        ],
        theme: 'plain'
      })
    }

    const finalTableY = filasTabla.length > 0
      ? (doc.lastAutoTable?.finalY || tableStartY + 10)
      : tableStartY + 6

    if (filasTabla.length === 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.text('Sin totales registrados', pageWidth / 2, tableStartY + 4, { align: 'center' })
    }

    doc.setDrawColor(0, 0, 0)
    doc.line(4, finalTableY, pageWidth - 4, finalTableY)

    const totalesStyle = new Style(9, 'bold', 1.15, 'right')
    const totalesSection = new Section(doc, 4, finalTableY + 1.5, totalesStyle, pageWidth - 8)
    totalesSection.write([
      `TOTAL SISTEMA:  S/ ${totalSistema.toFixed(2)}`,
      `TOTAL FÍSICO DECL.:  S/ ${totalDeclarado.toFixed(2)}`,
      `DIFERENCIA TOTAL:  ${totalDiferencia >= 0 ? '+' : ''}S/ ${totalDiferencia.toFixed(2)}`
    ])

    let nextY = totalesSection.y + 1.5
    doc.setDrawColor(0, 0, 0)
    doc.line(4, nextY, pageWidth - 4, nextY)

    if (obsTexto) {
      const obsSection = new Section(doc, 4, nextY + 1.5, infoStyle, pageWidth - 8)
      obsSection.write('OBSERVACIÓN:', boldStyle)
      obsSection.write(obsTexto)
      nextY = obsSection.y + 1.5
      doc.line(4, nextY, pageWidth - 4, nextY)
    }

    const sig1Y = nextY + 16
    doc.line(14, sig1Y, pageWidth - 14, sig1Y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text('Firma Cajero', pageWidth / 2, sig1Y + 3.5, { align: 'center' })

    const sig2Y = sig1Y + 15
    doc.line(14, sig2Y, pageWidth - 14, sig2Y)
    doc.text('Firma Supervisor / Administrador', pageWidth / 2, sig2Y + 3.5, { align: 'center' })

    doc.setFontSize(7)
    doc.text('Documento no fiscal · Control de caja', pageWidth / 2, sig2Y + 9, { align: 'center' })

    if (doPrint) {
      printBlob(doc.output('bloburl'))
    }
    return doc
  } catch (err) {
    console.error('[ticketPrint] Error generando ticket de cierre:', err)
    toast.error('Error al imprimir ticket', 'No se pudo generar el ticket de cierre de caja.')
    return null
  }
}
