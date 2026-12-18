/**
 * Utilidad global de cálculos matemáticos de facturación y ventas (Operaciones.js).
 * Centraliza las fórmulas de cálculo de subtotal, IGV (18%) y total.
 * Sin redondeo de ajuste (descarta redondeos arbitrarios).
 */

export const TASA_IGV = 0.18
export const MONTO_ICBPER = 0.30
export const FACTOR_MONETARIO = 1000

/**
 * Determina el tipo de clasificación fiscal a partir del código de afectación SUNAT.
 * 10-17: Gravadas
 * 20: Exonerada onerosa
 * 21: Exonerada gratuita
 * 30: Inafecta onerosa
 * 31-37: Inafecta gratuita
 * 40: Exportación
 * ICBPER: impuesto a bolsas plásticas
 */
export function getGrupoAfectacion(codigoAfectacion = '10') {
  const cod = String(codigoAfectacion || '10').trim()
  const num = parseInt(cod, 10)

  if (cod === '19' || cod === 'ICBPER') {
    return 'ICBPER'
  }
  if (num >= 11 && num <= 16) {
    return 'GRAVADA_GRATUITA'
  }
  if (num === 17) {
    return 'IVAP'
  }
  if (num === 10) {
    return 'GRAVADA'
  }
  if (num === 20) {
    return 'EXONERADA'
  }
  if (num === 21) {
    return 'EXONERADA_GRATUITA'
  }
  if (num === 30) {
    return 'INAFECTA'
  }
  if (num >= 31 && num <= 37) {
    return 'INAFECTA_GRATUITA'
  }
  if (num === 40) {
    return 'EXPORTACION'
  }
  return 'GRAVADA'
}

/**
 * Calcula los totales de una lista de ítems de venta / preventa separando bases fiscales.
 * Utiliza factor monetario 1000 para evitar micro-ruido de punto flotante sin redondeo tipo floor.
 * @param {Array} items - Lista de ítems con { cantidad, precio_unitario, descuento, tipo_afectacion_igv, es_gratuito, es_icbper }
 * @returns {{ subtotal: number, gravado: number, exonerado: number, inafecto: number, gratuito: number, icbper: number, igv: number, total: number }}
 */
export function calcularTotalesVenta(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      subtotal: 0.00,
      gravado: 0.00,
      exonerado: 0.00,
      inafecto: 0.00,
      gratuito: 0.00,
      icbper: 0.00,
      igv: 0.00,
      total: 0.00
    }
  }

  let totalGravadoConIgvScaled = 0
  let exoneradoTotalScaled = 0
  let inafectoTotalScaled = 0
  let gratuitoTotalScaled = 0
  let icbperTotalScaled = 0

  items.forEach((item) => {
    const cant = Number(item.cantidad || 0)
    const precio = Number(item.precio_unitario || item.precio || 0)
    const isGratuito = Boolean(item.gratuito || item.es_gratuito)
    const desc = isGratuito ? 0 : Number(item.descuento || 0)

    const afectacion = String(item.tipo_afectacion_igv || item.tipo_tributo_id || '10')
    const grupo = getGrupoAfectacion(afectacion)

    if (isGratuito || grupo === 'GRAVADA_GRATUITA' || grupo === 'EXONERADA_GRATUITA' || grupo === 'INAFECTA_GRATUITA') {
      // Ítems gratuitos: no suman al total a cobrar; valor referencial
      const valorRefScaled = Math.round(cant * precio * FACTOR_MONETARIO)
      gratuitoTotalScaled += valorRefScaled
      return
    }

    if (grupo === 'ICBPER' || Boolean(item.es_icbper)) {
      const icbperItemScaled = Math.round(cant * MONTO_ICBPER * FACTOR_MONETARIO)
      icbperTotalScaled += icbperItemScaled
      return
    }

    if (grupo === 'EXONERADA') {
      // Exonerada: Base íntegra tasa 0%, sin desglose 1.18. Descuento directo en soles a la base
      const totalItemScaled = Math.max(0, Math.round((cant * precio - desc) * FACTOR_MONETARIO))
      exoneradoTotalScaled += totalItemScaled
      return
    }

    if (grupo === 'INAFECTA' || grupo === 'EXPORTACION') {
      // Inafecta: Base íntegra tasa 0%, sin desglose 1.18. Casillero independiente
      const totalItemScaled = Math.max(0, Math.round((cant * precio - desc) * FACTOR_MONETARIO))
      inafectoTotalScaled += totalItemScaled
      return
    }

    // Gravados (10, 17, etc.): Precio incluye IGV (1.18)
    const totalItemConIgv = Math.max(0, cant * precio - desc)
    totalGravadoConIgvScaled += Math.round(totalItemConIgv * FACTOR_MONETARIO)
  })

  // Conversión exacta respetando la suma de precios finales (Punto de Venta Retail)
  const totalGravadoConIgv = totalGravadoConIgvScaled / FACTOR_MONETARIO
  const gravado = Number((totalGravadoConIgv / (1 + TASA_IGV)).toFixed(2))
  const igv = Number((totalGravadoConIgv - gravado).toFixed(2))
  const exonerado = Number((exoneradoTotalScaled / FACTOR_MONETARIO).toFixed(2))
  const inafecto = Number((inafectoTotalScaled / FACTOR_MONETARIO).toFixed(2))
  const gratuito = Number((gratuitoTotalScaled / FACTOR_MONETARIO).toFixed(2))
  const icbper = Number((icbperTotalScaled / FACTOR_MONETARIO).toFixed(2))

  // Total final exacto: suma de todos los totales cobrables
  const total = Number((totalGravadoConIgv + exonerado + inafecto + icbper).toFixed(2))

  return {
    subtotal: Number((gravado + exonerado + inafecto).toFixed(2)),
    gravado,
    exonerado,
    inafecto,
    gratuito,
    icbper,
    igv,
    total
  }
}

/**
 * Calcula el importe de un ítem individual respetando gratuidad y factor monetario.
 * @param {number} cantidad
 * @param {number} precioUnitario
 * @param {number} descuento
 * @param {boolean} esGratuito
 * @returns {number}
 */
export function calcularSubtotalItem(cantidad = 0, precioUnitario = 0, descuento = 0, esGratuito = false) {
  if (esGratuito) return 0.00
  const cant = Number(cantidad || 0)
  const precio = Number(precioUnitario || 0)
  const desc = Number(descuento || 0)
  const totalScaled = Math.max(0, Math.round((cant * precio - desc) * FACTOR_MONETARIO))
  return Number((totalScaled / FACTOR_MONETARIO).toFixed(2))
}

export function getFechaLimaIso(dateInput = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(dateInput)
}

export function addDaysIso(dateStr, days) {
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * Formatea una fecha/hora al estándar de listados: DD/MM/YYYY hh:mm a.m./p.m. (zona horaria America/Lima).
 * Ejemplo: 14/12/2026 12:51 p.m.
 * @param {string|Date|number} value
 * @param {string} fallback
 * @returns {string}
 */
export function formatearFechaHora(value, fallback = '-') {
  if (!value) return fallback

  let date
  if (value instanceof Date) {
    date = value
  } else {
    const str = String(value).trim()
    if (!str) return fallback
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      date = new Date(`${str}T00:00:00-05:00`)
    } else {
      date = new Date(str)
    }
  }

  if (Number.isNaN(date.getTime())) return fallback

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).formatToParts(date)

  const map = {}
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value
  }

  const period = String(map.dayPeriod || '').toLowerCase() === 'am' ? 'a.m.' : 'p.m.'
  return `${map.day}/${map.month}/${map.year} ${map.hour}:${map.minute} ${period}`
}

/**
 * Formatea un monto numérico al estándar monetario con separador de miles y 2 decimales (ej: 45,019.00).
 * @param {number|string|null|undefined} value
 * @param {{ withSymbol?: boolean, symbol?: string, fallback?: string }} options
 * @returns {string}
 */
export function formatearMoneda(value, { withSymbol = false, symbol = 'S/', fallback = '0.00' } = {}) {
  const isEmpty = value === null || value === undefined || String(value).trim() === ''
  const num = isEmpty ? NaN : Number(value)

  if (!Number.isFinite(num)) {
    return withSymbol ? `${symbol} ${fallback}` : fallback
  }

  const formatted = num.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })

  return withSymbol ? `${symbol} ${formatted}` : formatted
}

/**
 * Calcula cronograma de cuotas al crédito operando en céntimos enteros (R169).
 */
export function calcularCronogramaCredito({ totalVisual, cantDiasCredito, cantCuotas, fechaEmision }) {
  const totalNum = Number(totalVisual)
  const dias = Number(cantDiasCredito)
  const n = Number(cantCuotas)

  if (!Number.isFinite(totalNum) || totalNum <= 0) {
    return { valid: false, error: 'El total de la venta debe ser mayor a S/ 0.00.', cuotas: [] }
  }
  if (!Number.isInteger(dias) || dias < 1) {
    return { valid: false, error: 'La cantidad de días debe ser un entero mayor o igual a 1.', cuotas: [] }
  }
  if (!Number.isInteger(n) || n < 1) {
    return { valid: false, error: 'La cantidad de cuotas debe ser un entero mayor o igual a 1.', cuotas: [] }
  }

  const totalInt = Math.round(totalNum * 100)
  const cuotaBase = Math.floor(totalInt / n)
  if (cuotaBase < 1) {
    return { valid: false, error: 'El monto por cuota no puede ser menor a S/ 0.01.', cuotas: [] }
  }

  const fechaBase = fechaEmision ? String(fechaEmision).slice(0, 10) : getFechaLimaIso()
  const resto = totalInt - cuotaBase * n
  const cuotas = []

  for (let i = 1; i <= n; i++) {
    const d = i === n ? dias : Math.max(1, Math.round((dias * i) / n))
    const montoInt = i === n ? cuotaBase + resto : cuotaBase
    cuotas.push({
      numero_cuota: i,
      fecha_programada: addDaysIso(fechaBase, d),
      monto: Number((montoInt / 100).toFixed(2))
    })
  }

  return {
    valid: true,
    error: null,
    cant_dias_credito: dias,
    cant_cuotas: n,
    fecha_vencimiento: cuotas[cuotas.length - 1]?.fecha_programada || fechaBase,
    cuotas
  }
}

export default {
  TASA_IGV,
  MONTO_ICBPER,
  FACTOR_MONETARIO,
  getGrupoAfectacion,
  calcularTotalesVenta,
  calcularSubtotalItem,
  getFechaLimaIso,
  addDaysIso,
  formatearFechaHora,
  formatearMoneda,
  calcularCronogramaCredito
}
