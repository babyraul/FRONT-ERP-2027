import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

export const TIPO_COMPROBANTE_META = {
  '01': {
    code: '01',
    label: 'Factura',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
  },
  '03': {
    code: '03',
    label: 'Boleta',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  },
  '07': {
    code: '07',
    label: 'Nota Crédito',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
  '08': {
    code: '08',
    label: 'Nota Débito',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  },
}

export function getTipoComprobanteMeta(codigo) {
  const code = String(codigo || '01').trim().padStart(2, '0')
  return (
    TIPO_COMPROBANTE_META[code] || {
      code,
      label: `Tipo ${code}`,
      badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    }
  )
}

export function getCurrentPeriodoMMAAAA() {
  const now = new Date()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const yyyy = now.getFullYear()
  return `${mm}/${yyyy}`
}

export function mmAAAAtoAAAAMM(mmAAAA) {
  const raw = String(mmAAAA || '').trim()
  const match = raw.match(/^(\d{2})\/(\d{4})$/)
  if (!match) return ''
  return `${match[2]}${match[1]}`
}

export function aaaammToMMAAAA(aaaamm) {
  const raw = String(aaaamm || '').trim()
  const match = raw.match(/^(\d{4})(\d{2})$/)
  if (!match) return ''
  return `${match[2]}/${match[1]}`
}

function normalizeFechaPreview(fechaStr) {
  const raw = String(fechaStr || '').trim()
  const match = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (match) return `${match[3]}-${match[2]}-${match[1]}`
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  return null
}

/**
 * Preview cliente de archivo .txt delimitado por `|` (Propuesta RCE SUNAT)
 */
export function parsearPreviewTxtSire(txtContent) {
  const raw = String(txtContent || '').replace(/^\uFEFF/, '')
  if (!raw.trim()) return { totalLineas: 0, validos: 0, documentos: [] }

  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0)
  const documentos = []

  for (const line of lines) {
    const cols = line.split('|')
    if (cols.length < 20) continue
    const ruc = String(cols[12] || '').trim()
    const serie = String(cols[7] || '').trim().toUpperCase()
    const correlativo = String(cols[9] || '').trim().replace(/^0+/, '') || '0'
    const fechaEmision = normalizeFechaPreview(cols[4])
    if (!/^\d{11}$/.test(ruc) || !serie || !fechaEmision) continue

    const montoTotal = parseFloat(cols[24]) || 0
    const fechaConstancia = String(cols[30] || '').trim()
    const nroConstancia = String(cols[31] || '').trim()
    const indSpot = String(cols[37] || '').trim().toUpperCase()
    const aplicaDetraccion = Boolean(fechaConstancia || nroConstancia || indSpot === 'D' || indSpot === '1')

    documentos.push({
      proveedor_ruc: ruc,
      proveedor_nombre: String(cols[13] || 'PROVEEDOR SIRE').trim().toUpperCase().slice(0, 250),
      tipo_comprobante: String(cols[6] || '01').trim().padStart(2, '0'),
      serie,
      correlativo,
      fecha_emision: fechaEmision,
      fecha_vencimiento: normalizeFechaPreview(cols[5]),
      monto_neto: parseFloat(cols[14]) || 0,
      monto_igv: parseFloat(cols[15]) || 0,
      monto_total: montoTotal,
      moneda: String(cols[25] || 'PEN').trim().toUpperCase() || 'PEN',
      aplica_detraccion: aplicaDetraccion,
      tasa_detraccion: aplicaDetraccion ? 10 : 0,
      monto_detraccion: aplicaDetraccion ? Number((montoTotal * 0.1).toFixed(4)) : 0,
      tipo_adquisicion: aplicaDetraccion ? 'SPOT_SUNAT' : 'MERCADERIA',
    })
  }

  return {
    totalLineas: lines.length,
    validos: documentos.length,
    documentos,
  }
}

export function formatMoney(amount, currency = 'PEN') {
  const num = Number(amount || 0)
  const symbol = String(currency || 'PEN').toUpperCase() === 'USD' ? '$' : 'S/'
  return `${symbol} ${num.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function exportarSireExcel(docs = [], periodoMMAAAA = '') {
  const safePeriod = String(periodoMMAAAA || getCurrentPeriodoMMAAAA()).replace('/', '_')
  const rows = (docs || []).map((d) => ({
    Periodo: d?.periodo || '',
    Tipo: getTipoComprobanteMeta(d?.tipo_comprobante).label,
    Serie: d?.serie || '',
    Correlativo: d?.correlativo || '',
    'F. Emisión': d?.fecha_emision ? formatearFechaHora(d.fecha_emision) : '-',
    'RUC Proveedor': d?.proveedor_ruc || '',
    'Razón Social': d?.proveedor_nombre || '',
    Moneda: d?.moneda || 'PEN',
    'Monto Neto': Number(d?.monto_neto || 0),
    IGV: Number(d?.monto_igv || 0),
    'Aplica Detracción': d?.aplica_detraccion ? 'SÍ' : 'NO',
    'Tasa %': Number(d?.tasa_detraccion || 0),
    'Monto Detracción': Number(d?.monto_detraccion || 0),
    'Monto Total': Number(d?.monto_total || 0),
    Estado: d?.estado_reconciliacion || 'PENDIENTE',
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Compras SIRE')
  XLSX.writeFile(wb, `Sire_Compras_${safePeriod}.xlsx`)
}

export function exportarSirePdf(docs = [], periodoMMAAAA = '') {
  const safePeriod = String(periodoMMAAAA || getCurrentPeriodoMMAAAA()).replace('/', '_')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })

  doc.setFontSize(14)
  doc.text(`Compras SIRE (RCE) - Período ${periodoMMAAAA || ''}`, 40, 38)
  doc.setFontSize(9)
  doc.text(`Generado: ${formatearFechaHora(new Date())}`, 40, 54)

  const body = (docs || []).map((d) => [
    getTipoComprobanteMeta(d?.tipo_comprobante).label,
    `${d?.serie || ''}-${d?.correlativo || ''}`,
    d?.fecha_emision ? formatearFechaHora(d.fecha_emision) : '-',
    `${d?.proveedor_ruc || ''} ${d?.proveedor_nombre || ''}`.trim().slice(0, 36),
    d?.moneda || 'PEN',
    Number(d?.monto_neto || 0).toFixed(2),
    Number(d?.monto_igv || 0).toFixed(2),
    d?.aplica_detraccion ? `${Number(d?.tasa_detraccion || 0)}% (${Number(d?.monto_detraccion || 0).toFixed(2)})` : '-',
    Number(d?.monto_total || 0).toFixed(2),
    d?.estado_reconciliacion || 'PENDIENTE',
  ])

  autoTable(doc, {
    startY: 66,
    head: [['Tipo', 'Comprobante', 'F. Emisión', 'Proveedor', 'Mon.', 'Neto', 'IGV', 'Detracción', 'Total', 'Estado']],
    body,
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [1, 165, 156] },
  })

  doc.save(`Sire_Compras_${safePeriod}.pdf`)
}
