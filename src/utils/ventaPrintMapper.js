import { usePrintCacheStore } from '../store/usePrintCacheStore.js'

/**
 * Utilidades y mapeo unificado de datos de Venta / Empresa / Sucursal / Turno
 * para los generadores PDF (Ticket térmico y A4).
 */

export const VALE = 1
export const FACTURA = 2
export const BOLETA = 3

export function decimalAdjust(type, value, exp) {
  const num = Number(value || 0)
  if (!Number.isFinite(num)) return 0
  if (typeof exp === 'undefined' || +exp === 0) {
    return Math[type](num)
  }
  const expNum = +exp
  if (Number.isNaN(num) || !(typeof expNum === 'number' && expNum % 1 === 0)) {
    return NaN
  }
  let str = num.toString().split('e')
  let adjusted = Math[type](+(str[0] + 'e' + (str[1] ? +str[1] - expNum : -expNum)))
  str = adjusted.toString().split('e')
  return +(str[0] + 'e' + (str[1] ? +str[1] + expNum : expNum))
}

export function formatFechaPe(fecha, format = 'DD-MM-YYYY HH:mm') {
  const date = fecha ? new Date(fecha) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yyyy = date.getFullYear()
  const hh = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  const ss = String(date.getSeconds()).padStart(2, '0')

  if (format === 'DD-MM-YYYY') return `${dd}-${mm}-${yyyy}`
  if (format === 'DD/MM/YYYY') return `${dd}/${mm}/${yyyy}`
  if (format === 'HH:mm:ss') return `${hh}:${min}:${ss}`
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`
}

export function calculateVueltoToDisplay(venta) {
  const vuelto = Number(venta?.Vuelto ?? venta?.vuelto ?? 0)
  return vuelto > 0 ? vuelto.toFixed(2) : '0.00'
}

export async function loadImagePublic(path) {
  return usePrintCacheStore.getState().getStaticLogo(path)
}

/**
 * Estrategia de 2 pasos (local + fallback remoto) respaldada por caché Zustand.
 */
export async function loadLogoByRUC(ruc, tipoImagen = 'logo', extImg = 'png') {
  return usePrintCacheStore.getState().getLogoByRUC(ruc, tipoImagen, extImg)
}

export async function loadLogoSafe(logoUrl = '/images/mifacturaperu.png') {
  return usePrintCacheStore.getState().getStaticLogo(logoUrl)
}

/**
 * Obtiene información completa de empresa, sucursal y turno de caja activo
 * desde la caché Zustand (una sola consulta por sede/sesión).
 */
export async function fetchContextoImpresion(authUser) {
  return usePrintCacheStore.getState().ensureContext(authUser)
}

/**
 * Normaliza un registro de venta de pERP-2027 al formato { DetallesVenta, Venta }
 * esperado por `printTicket` y `crearDocPdfV2`.
 */
export function mapVentaParaImpresion(
  dataVenta = {},
  authUser = null,
  empresaInfo = null,
  sucursalInfo = null,
  turnoInfo = null
) {
  const rawItems = Array.isArray(dataVenta.items)
    ? dataVenta.items
    : Array.isArray(dataVenta.detalles)
      ? dataVenta.detalles
      : []

  const DetallesVenta = rawItems.map((it, idx) => {
    const cantidad = Number(it.cantidad || 1)
    const precioUnit = Number(it.precio_unitario ?? it.precio ?? 0)
    const descuento = Number(it.descuento || 0)
    const importe = Number(it.total ?? Math.max(0, cantidad * precioUnit - descuento))
    return {
      Indice: idx + 1,
      Codigo: it.producto_codigo || it.codigo || '-',
      NombreProducto: it.producto_nombre || it.descripcion || it.nombre || 'Item',
      Cantidad: cantidad,
      Unidad: it.unidad_medida || it.presentacion_um || it.unidad || 'NIU',
      PrecioVenta: precioUnit,
      Descuento: descuento,
      Importe: importe
    }
  })

  const tipoDocNorm = String(
    dataVenta.tipo_documento || dataVenta.tipo_comprobante_id || 'boleta'
  ).toLowerCase()
  const esFactura = tipoDocNorm === 'factura' || tipoDocNorm === '01'
  const esVale = tipoDocNorm === 'vale' || tipoDocNorm === 'vl'

  const IdTipoDocumentoSunat = esVale ? VALE : esFactura ? FACTURA : BOLETA
  const CodigoTipoComprobante = esFactura ? '01' : esVale ? 'VL' : '03'
  const TipoComprobante = esFactura
    ? 'FACTURA ELECTRÓNICA'
    : esVale
      ? 'VALE DE VENTA'
      : 'BOLETA DE VENTA ELECTRÓNICA'

  let serie = dataVenta.serie || ''
  let correlativo = dataVenta.correlativo || ''
  if ((!serie || !correlativo) && dataVenta.numero && String(dataVenta.numero).includes('-')) {
    const [s, c] = String(dataVenta.numero).split('-')
    if (!serie) serie = s
    if (!correlativo) correlativo = c
  }

  const acceso = authUser?.active_acceso || authUser?.accesos?.[0] || null

  const empresaRuc =
    dataVenta.empresa_ruc ||
    empresaInfo?.ruc ||
    sucursalInfo?.ruc ||
    authUser?.empresa_ruc ||
    authUser?.empresa?.ruc ||
    ''

  const empresaNombre =
    dataVenta.empresa_nombre ||
    empresaInfo?.razon_social ||
    empresaInfo?.nombre_comercial ||
    sucursalInfo?.razon_social ||
    acceso?.empresa_nombre ||
    authUser?.empresa_nombre ||
    authUser?.empresa?.razon_social ||
    'MIFACTURAPERU'

  const empresaDireccion =
    dataVenta.empresa_direccion ||
    empresaInfo?.direccion ||
    empresaInfo?.direccion_fiscal ||
    authUser?.empresa_direccion ||
    ''

  const sucursalNombre =
    dataVenta.sucursal_nombre ||
    sucursalInfo?.nombre_comercial ||
    sucursalInfo?.nombre ||
    acceso?.sucursal_nombre ||
    authUser?.sucursal_nombre ||
    authUser?.branch_nombre ||
    authUser?.sucursal?.nombre ||
    'Sucursal Principal'

  const sucursalDireccion =
    dataVenta.sucursal_direccion ||
    sucursalInfo?.direccion ||
    authUser?.sucursal_direccion ||
    authUser?.branch_direccion ||
    authUser?.sucursal?.direccion ||
    ''

  const tel1 =
    dataVenta.telefono_uno ||
    sucursalInfo?.telefono1 ||
    empresaInfo?.telefono1 ||
    empresaInfo?.telefono ||
    0
  const tel2 =
    dataVenta.telefono_dos ||
    sucursalInfo?.telefono2 ||
    empresaInfo?.telefono2 ||
    0

  const nombreCaja =
    dataVenta.caja_nombre ||
    turnoInfo?.identificador_caja ||
    turnoInfo?.caja_nombre ||
    acceso?.rol_nombre ||
    authUser?.rol_nombre ||
    ''

  const modalidadPago =
    dataVenta.modalidad_pago ||
    (String(dataVenta.tipo_pago_id) === '2' ? 'CRÉDITO' : 'CONTADO')

  const docCliente = String(dataVenta.cliente_numero_documento || '99999999').trim()
  const codigoDocCliente = docCliente.length === 11 ? 6 : docCliente.length === 8 ? 1 : 0

  const descItems = DetallesVenta.reduce((acc, d) => acc + Number(d.Descuento || 0), 0)
  const total = Number(dataVenta.total ?? dataVenta.total_venta ?? 0)

  const Venta = {
    IdRegistroVenta: dataVenta.id || null,
    Ruc: empresaRuc,
    Empresa: empresaNombre,
    Direccion: empresaDireccion,
    Sucursal: sucursalNombre,
    DireccionSucursal: sucursalDireccion,
    TelefonoDos: tel1,
    TelefonoTres: tel2,
    LogoUrl: dataVenta.logo_url || empresaInfo?.logo_url || '',
    IdTipoDocumentoSunat,
    CodigoTipoComprobante,
    TipoComprobante,
    Serie: serie || 'S/N',
    NumeroComprobante: correlativo ? String(correlativo).padStart(8, '0') : '',
    FechaEmision: dataVenta.fecha_emision || new Date().toISOString(),
    NombreCaja: nombreCaja,
    NombreEmpleado: dataVenta.usuario_nombre || authUser?.nombres || authUser?.nombre || '',
    ApellidoEmpleado: authUser?.apellidos || '',
    RazonSocial: dataVenta.cliente_nombre || 'VARIOS',
    NroTipoDocumento: docCliente,
    CodigoDocumentoCliente: codigoDocCliente,
    ClienteDireccion: dataVenta.cliente_direccion || '',
    Celular: dataVenta.cliente_celular || '',
    Alias: dataVenta.placa || '',
    aliasPlaca: dataVenta.placa || '',
    GuiaRemision: dataVenta.guia_remision || '',
    OrdenCompra: dataVenta.orden_compra || '',
    Observacion: dataVenta.observaciones || '',
    Simbolo: 'S/',
    Abreviatura: 'PEN',
    IdModalidadPago: String(modalidadPago).toUpperCase(),
    CantidadDiasCredito: dataVenta.cant_dias_credito || 0,
    FechaPago: dataVenta.fecha_pago || '',
    PlazoEntrega: dataVenta.plazo_entrega || '',
    Letras: dataVenta.letras || '',
    Gravadas: Number(dataVenta.gravadas || 0),
    Exoneradas: Number(dataVenta.exoneradas || 0),
    Inafectas: Number(dataVenta.inafectas || 0),
    Gratuitas: Number(dataVenta.gratuitas || 0),
    ICBPER: Number(dataVenta.icbper || 0),
    ISC: Number(dataVenta.isc || 0),
    IVAP: Number(dataVenta.ivap || 0),
    IGV: Number(dataVenta.igv || 0),
    DescuentoTotal: Number(dataVenta.descuento || 0),
    descItems,
    Redondeo: Number(dataVenta.redondeo || 0),
    TotalRedondeo: Number(dataVenta.total_redondeo || total),
    Total: total,
    Vuelto: Number(dataVenta.vuelto || 0),
    retencion: Number(dataVenta.retencion || 0),
    Pagos: Array.isArray(dataVenta.pagos) ? dataVenta.pagos : []
  }

  return { DetallesVenta, Venta }
}
