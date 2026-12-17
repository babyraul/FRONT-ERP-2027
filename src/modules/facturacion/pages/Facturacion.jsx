import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PaperAirplaneIcon,
  EyeIcon,
  PrinterIcon,
  DocumentDuplicateIcon,
  ArrowDownTrayIcon,
  XCircleIcon,
  ArrowPathIcon,
  InformationCircleIcon,
  ExclamationTriangleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  DocumentTextIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import {
  ExportExcelButton,
  RefreshButton,
  ToolbarActionButton
} from '../../../components/ui/ActionButtons.jsx'
import RowActionMenu from '../../../components/ui/RowActionMenu.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/dateRangeUtils.js'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import VentaDetalleModal from '../../gestionVentas/components/VentaDetalleModal.jsx'
import { ventaController } from '../../gestionVentas/controllers/ventaController.js'
import { facturacionController } from '../controllers/facturacion.js'
import ModalTransmitiendoSunat from '../components/ModalTransmitiendoSunat.jsx'
import ModalComunicarBaja from '../components/ModalComunicarBaja.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { printTicketVenta } from '../../../utils/ticketVentaPrint.js'
import { printVentaA4 } from '../../../utils/A4VentaPrint.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

const BADGE_SUNAT = {
  ACEPTADO: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  PENDIENTE: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  ANULACION_PENDIENTE: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  EN_PROCESO: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  OBSERVADO: 'bg-yellow-50 text-yellow-700 dark:bg-yellow-950/60 dark:text-yellow-300',
  RECHAZADO: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  ERROR: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  ANULADO: 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  NO_APLICA: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
}

const OPCIONES_ESTADO_COMERCIAL = [
  { value: 'EMITIDO', label: 'EMITIDO' },
  { value: 'ANULADO', label: 'ANULADO' }
]

const OPCIONES_ESTADO_SUNAT = [
  { value: 'PENDIENTE', label: 'PENDIENTE' },
  { value: 'EN_PROCESO', label: 'EN PROCESO' },
  { value: 'ACEPTADO', label: 'ACEPTADO' },
  { value: 'OBSERVADO', label: 'OBSERVADO' },
  { value: 'RECHAZADO', label: 'RECHAZADO' },
  { value: 'ERROR', label: 'ERROR' },
  { value: 'ANULADO', label: 'ANULADO (BAJA)' }
]

const getFirstDayOfMonthStr = () => {
  const now = new Date()
  return toDateStr(new Date(now.getFullYear(), now.getMonth(), 1))
}

const PILL_TIPOS = [
  { id: '', label: 'Todos SUNAT' },
  { id: '03', label: 'Boletas' },
  { id: '01', label: 'Facturas' },
  { id: '07', label: 'Notas Crédito' },
  { id: '08', label: 'Notas Débito' }
]

function getEstadoSunat(doc) {
  if (doc.estado_sunat) return String(doc.estado_sunat).toUpperCase()
  if (String(doc.estado || '').toUpperCase() === 'ANULADO' && doc.baja_ticket) return 'ANULADO'
  return doc.facturado ? 'ACEPTADO' : 'PENDIENTE'
}

function diasDesdeEmision(fechaEmision) {
  if (!fechaEmision) return 999
  const em = new Date(fechaEmision)
  if (Number.isNaN(em.getTime())) return 999
  const now = new Date()
  const emDay = new Date(em.getFullYear(), em.getMonth(), em.getDate())
  const nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.floor((nowDay.getTime() - emDay.getTime()) / (1000 * 60 * 60 * 24))
}

function puedeComunicarBaja(doc) {
  const est = String(doc.estado || '').toUpperCase()
  const estSunat = getEstadoSunat(doc)
  const dias = diasDesdeEmision(doc.fecha_emision)
  return est === 'EMITIDO' && estSunat === 'ACEPTADO' && !doc.baja_ticket && dias >= 0 && dias <= 3
}

export default function Facturacion() {
  const navigate = useNavigate()
  const { hasPermission } = usePermission()

  const canCambiarFechas = hasPermission('facturacion.cambiar_fechas')
  const canSeeTotalOnVentas = hasPermission('facturacion.ver_totales')
  const canSeeTotalColumnVentas = hasPermission('facturacion.ver_columna_totales')
  const canShowPaymentInfo = hasPermission('facturacion.ver_info_pagos')
  const canExportarReporte = hasPermission('facturacion.exportar_reporte')
  const canComunicarBajaPerm = hasPermission('facturacion.eliminar')

  const [documentos, setDocumentos] = useState([])
  const [filteredDocumentos, setFilteredDocumentos] = useState([])
  const [sunatConfig, setSunatConfig] = useState(null)
  const [resumenSunat, setResumenSunat] = useState(null)
  const [loading, setLoading] = useState(false)

  const [fechaInicio, setFechaInicio] = useState(getFirstDayOfMonthStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)
  const [filtroTipo, setFiltroTipo] = useState('')
  const [filtroEstadoComercial, setFiltroEstadoComercial] = useState('')
  const [filtroEstadoSunat, setFiltroEstadoSunat] = useState('')
  const [busqueda, setBusqueda] = useState('')

  const [selectedVenta, setSelectedVenta] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const [inFlightDocId, setInFlightDocId] = useState(null)
  const [sendingBulk, setSendingBulk] = useState(false)
  const [txModal, setTxModal] = useState({ open: false, mode: 'individual', step: 0, current: 0, total: 1, label: '' })
  const [bajaModal, setBajaModal] = useState({ open: false, doc: null, loading: false })
  const [reprintModal, setReprintModal] = useState({ open: false, doc: null, loading: false })

  const loadDocumentos = useCallback(async () => {
    setLoading(true)
    const params = {
      fecha_inicio: fechaInicio || undefined,
      fecha_fin: fechaFin || undefined
    }

    const [ventasRes, configRes, resumenRes] = await Promise.all([
      ventaController.getVentas(params),
      facturacionController.getEstadoConfiguracionSunat(),
      facturacionController.getResumenSunat(params)
    ])

    if (configRes?.success && configRes.data) {
      setSunatConfig(configRes.data)
    }
    if (resumenRes?.success && resumenRes.data) {
      setResumenSunat(resumenRes.data)
    }

    if (ventasRes.success && Array.isArray(ventasRes.data)) {
      const electronicos = ventasRes.data.filter((v) => {
        const tipoComp = String(v.tipo_comprobante_id || '')
        const tipoDoc = String(v.tipo_documento || '').toLowerCase()
        return (
          ['01', '03', '07', '08'].includes(tipoComp) ||
          ['factura', 'boleta', 'nota_credito', 'nota_debito'].includes(tipoDoc)
        )
      })
      setDocumentos(electronicos)
      setFilteredDocumentos(electronicos)
    } else {
      toast.error('Error al cargar comprobantes', ventasRes.message || 'No se pudieron obtener los comprobantes.')
    }
    setLoading(false)
  }, [fechaInicio, fechaFin])

  useEffect(() => {
    loadDocumentos()
  }, [loadDocumentos])

  const { isLoading, handleRefresh } = useRefresh(loadDocumentos, loading)

  const documentosVisibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return documentos.filter((doc) => {
      if (filtroTipo && String(doc.tipo_comprobante_id || '') !== filtroTipo) {
        return false
      }
      if (filtroEstadoComercial) {
        const estCom = String(doc.estado || 'EMITIDO').toUpperCase()
        if (estCom !== filtroEstadoComercial) return false
      }
      if (filtroEstadoSunat) {
        const est = getEstadoSunat(doc)
        if (filtroEstadoSunat === 'PENDIENTE') {
          if (est !== 'PENDIENTE' && est !== 'EN_PROCESO') return false
        } else if (filtroEstadoSunat === 'RECHAZADO') {
          if (est !== 'RECHAZADO' && est !== 'ERROR') return false
        } else if (est !== filtroEstadoSunat) {
          return false
        }
      }
      if (q) {
        const serie = String(doc.serie || '').toLowerCase()
        const corr = String(doc.correlativo || '').toLowerCase()
        const numComp = `${serie}-${Number(doc.correlativo || 0)}`
        const ruc = String(doc.cliente_numero_documento || '').toLowerCase()
        const cliente = String(doc.cliente_nombre || '').toLowerCase()
        if (
          !serie.includes(q) &&
          !corr.includes(q) &&
          !numComp.includes(q) &&
          !ruc.includes(q) &&
          !cliente.includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [documentos, filtroTipo, filtroEstadoComercial, filtroEstadoSunat, busqueda])

  const pendingSunatDocs = useMemo(() => {
    return documentos.filter((doc) => {
      const est = String(doc.estado || '').toUpperCase()
      const estSunat = getEstadoSunat(doc)
      return est === 'EMITIDO' && ['PENDIENTE', 'ERROR', 'RECHAZADO'].includes(estSunat)
    })
  }, [documentos])

  const kpiResumen = useMemo(() => {
    if (resumenSunat) {
      return {
        total: Number(resumenSunat.total || 0),
        aceptados: Number(resumenSunat.aceptados || 0),
        pendientes: Number(resumenSunat.pendientes || 0) + Number(resumenSunat.en_proceso || 0),
        rechazados: Number(resumenSunat.rechazados || 0) + Number(resumenSunat.error || 0)
      }
    }
    let aceptados = 0
    let pendientes = 0
    let rechazados = 0
    documentos.forEach((d) => {
      const est = getEstadoSunat(d)
      if (est === 'ACEPTADO') aceptados++
      else if (est === 'PENDIENTE' || est === 'EN_PROCESO') pendientes++
      else if (est === 'RECHAZADO' || est === 'ERROR') rechazados++
    })
    return { total: documentos.length, aceptados, pendientes, rechazados }
  }, [resumenSunat, documentos])

  const toggleEstadoFilter = (target) => {
    setFiltroEstadoSunat((prev) => (prev === target ? '' : target))
  }

  const handleVerDetalle = async (venta) => {
    try {
      const res = await ventaController.getVentaById(venta.id)
      setSelectedVenta(res.success && res.data ? res.data : venta)
    } catch {
      setSelectedVenta(venta)
    }
    setIsModalOpen(true)
  }

  const handleReimprimir = (venta) => {
    setReprintModal({ open: true, doc: venta, loading: false })
  }

  const handleEjecutarReimpresion = async (formato) => {
    if (!reprintModal.doc || reprintModal.loading) return
    setReprintModal((prev) => ({ ...prev, loading: true }))
    try {
      const res = await ventaController.getVentaById(reprintModal.doc.id)
      const data = res?.success && res.data ? res.data : reprintModal.doc
      if (formato === 'a4') {
        await printVentaA4(data)
      } else {
        await printTicketVenta(data)
      }
    } catch {
      toast.error('Error al preparar impresión del comprobante')
    } finally {
      setReprintModal({ open: false, doc: null, loading: false })
    }
  }

  const handleDuplicar = useCallback(async (venta) => {
    try {
      setLoading(true)
      const res = await ventaController.getVentaById(venta.id)
      const ventaData = res.success && res.data ? res.data : venta
      const itemsMapped = (ventaData.items || []).map((it) => ({
        uniqueId: it.presentacion_id ? `${it.producto_id}-${it.presentacion_id}` : `${it.producto_id}-base`,
        producto_id: it.producto_id,
        presentacion_id: it.presentacion_id || null,
        nombre_producto: it.producto_nombre || 'PRODUCTO',
        nombre_presentacion: it.presentacion_nombre || 'PRINCIPAL',
        nombre_completo: `${it.producto_nombre || 'PRODUCTO'} ${it.presentacion_nombre || ''}`.trim().toUpperCase(),
        precio: Number(it.precio_unitario || 0),
        precio_unitario: Number(it.precio_unitario || 0),
        cantidad: Number(it.cantidad || 1),
        descuento: Number(it.descuento || 0),
        tarifa: 'menor',
        stock: 9999,
        unidad_medida_id: it.unidad_medida_id || 'NIU',
        unidad_medida: it.unidad_medida_id || 'NIU',
        es_facturable: true
      }))
      setLoading(false)
      navigate('/vender', {
        state: {
          preventaId: null,
          tipoDocumento: String(ventaData.tipo_documento || 'boleta').toLowerCase(),
          cliente: {
            id: ventaData.cliente_id,
            numero_documento: ventaData.cliente_numero_documento || '99999999',
            nombre_razon_social: ventaData.cliente_nombre || 'VARIOS',
            tipo_documento_id: ventaData.cliente_tipo_documento_id || '1'
          },
          cartItems: itemsMapped
        }
      })
    } catch {
      setLoading(false)
      toast.error('Error al duplicar comprobante')
    }
  }, [navigate])

  const handleTransmitirIndividual = useCallback(async (doc) => {
    if (inFlightDocId || sendingBulk) return
    const corr8 = String(doc.correlativo || 0).padStart(8, '0')
    const label = `${doc.serie || ''}-${corr8}`
    setInFlightDocId(doc.id)
    setTxModal({ open: true, mode: 'individual', step: 0, current: 1, total: 1, label })
    await new Promise((r) => setTimeout(r, 450))
    setTxModal((prev) => ({ ...prev, step: 1 }))
    await new Promise((r) => setTimeout(r, 450))
    setTxModal((prev) => ({ ...prev, step: 2 }))

    const res = await facturacionController.transmitirSunat(doc.id)
    const payload = res?.payload || res?.payload_preview || res?.detalles?.payload
    if (payload) {
      console.dir(payload)
    }

    if (res?.modo === 'MODO_INACTIVO') {
      setTxModal({ open: false, mode: 'individual', step: 0, current: 0, total: 1, label: '' })
      setInFlightDocId(null)
      toast.info('Modo Configuración SUNAT', 'El envío al operador está desactivado. Payload generado en consola.')
      return
    }
    if (res?.success) {
      setTxModal((prev) => ({ ...prev, step: 3 }))
      await new Promise((r) => setTimeout(r, 900))
      setTxModal({ open: false, mode: 'individual', step: 0, current: 0, total: 1, label: '' })
      setInFlightDocId(null)
      toast.success('Comprobante transmitido', `${label}: ${res.estado_sunat || 'ACEPTADO'}`)
      loadDocumentos()
    } else {
      setTxModal({ open: false, mode: 'individual', step: 0, current: 0, total: 1, label: '' })
      setInFlightDocId(null)
      toast.error('Error de transmisión SUNAT', res?.message || 'El operador rechazó o no pudo procesar el envío.')
      loadDocumentos()
    }
  }, [inFlightDocId, sendingBulk, loadDocumentos])

  const handleEnviarMasivo = async () => {
    if (pendingSunatDocs.length === 0 || sendingBulk || txModal.open) return
    const total = pendingSunatDocs.length
    setSendingBulk(true)
    for (let i = 0; i < total; i++) {
      const doc = pendingSunatDocs[i]
      const label = `${doc.serie || ''}-${Number(doc.correlativo || 0)}`
      setTxModal({ open: true, mode: 'bulk', step: 2, current: i + 1, total, label })
      await facturacionController.transmitirSunat(doc.id)
      if (i < total - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    }
    setSendingBulk(false)
    setTxModal({ open: false, mode: 'individual', step: 0, current: 0, total: 1, label: '' })
    toast.success('Envío masivo finalizado', `Se procesaron ${total} comprobantes.`)
    loadDocumentos()
  }

  const handleConfirmBaja = async (motivo) => {
    const doc = bajaModal.doc
    if (!doc) return
    setBajaModal((prev) => ({ ...prev, loading: true }))
    const res = await facturacionController.comunicarBaja(doc.id, motivo)
    setBajaModal({ open: false, doc: null, loading: false })
    if (res?.success) {
      toast.success('Baja comunicada', `Ticket OSE: ${res.ticket || 'Registrado'}`)
      loadDocumentos()
    } else {
      toast.error('Error al comunicar baja', res?.message || 'No se pudo procesar la baja en SUNAT.')
    }
  }

  const handleConsultarBaja = useCallback(async (doc) => {
    const res = await facturacionController.consultarBaja(doc.id)
    if (res?.baja_cdr_url) {
      toast.success('CDR de baja recuperado', `Ticket ${res.ticket}`)
      loadDocumentos()
    } else {
      toast.info('Ticket en proceso', res?.message || 'El CDR de baja aún no está disponible.')
    }
  }, [loadDocumentos])

  const handleExportExcel = () => {
    const dataset = filteredDocumentos.length > 0 || documentosVisibles.length === 0 ? filteredDocumentos : documentosVisibles
    if (dataset.length === 0) {
      toast.error('No hay comprobantes electrónicos para exportar')
      return
    }
    const data = dataset.map((v) => {
      const esCredito = String(v.tipo_pago_id || '') === '2' || v.modalidad_pago === 'Crédito'
      const tiposPagoExcel = v.tipos_pago
        ? v.tipos_pago.split(',').map(t => t.trim()).join(' - ')
        : (esCredito ? 'Crédito' : 'Efectivo')

      let montosPagoExcel
      if (v.montos_pago) {
        montosPagoExcel = v.montos_pago.split(',').map(m => `S/ ${parseFloat(m.trim()).toFixed(2)}`).join(' - ')
      } else if (esCredito) {
        montosPagoExcel = `S/ ${Number(v.monto_cobrado || 0).toFixed(2)}`
      } else {
        montosPagoExcel = `S/ ${Number(v.total || v.total_venta || 0).toFixed(2)}`
      }

      const row = {
        'Fecha Emisión': formatearFechaHora(v.fecha_emision || v.created_at, ''),
        'Tipo Comprobante': (v.tipo_documento || v.tipo_comprobante_id || '').toUpperCase(),
        'Serie': v.serie || '',
        'Número': v.correlativo ? String(v.correlativo).padStart(8, '0') : '',
        'Doc. Cliente': v.cliente_numero_documento || '',
        'Razón Social / Cliente': v.cliente_nombre || 'VARIOS',
        'Estado': (v.estado || 'EMITIDO').toUpperCase(),
        'Estado SUNAT': getEstadoSunat(v),
        'Mensaje SUNAT': v.observacion_sunat || ''
      }

      if (canShowPaymentInfo) {
        row['Medios de Pago'] = tiposPagoExcel
        row['Montos de Pago'] = montosPagoExcel
      }

      if (canSeeTotalColumnVentas) {
        row['Total'] = Number(v.total || v.total_venta || 0).toFixed(2)
      }

      row['Moneda'] = v.moneda || 'PEN'
      return row
    })
    exportToExcel(data, `Facturacion_Electronica_${fechaInicio}_al_${fechaFin}`, 'Facturacion')
  }

  const columns = useMemo(() => [
    {
      id: 'acciones',
      header: 'Acciones',
      cell: ({ row }) => {
        const v = row.original
        const estComercial = String(v.estado || '').toUpperCase()
        const estSunat = getEstadoSunat(v)
        const puedeEnviar = estComercial === 'EMITIDO' && !['ACEPTADO', 'ANULADO', 'ANULACION_PENDIENTE'].includes(estSunat)
        const isSendingThis = inFlightDocId === v.id
        const enviarLabel = isSendingThis
          ? 'Enviando a operador...'
          : sunatConfig?.envio_habilitado
            ? 'Enviar a operador'
            : 'Enviar a operador (Inactivo)'
        const isExpanded = row.getIsExpanded()

        return (
          <div className="flex items-center justify-center gap-1">
            <button
              type="button"
              onClick={row.getToggleExpandedHandler()}
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${isExpanded
                ? 'bg-[#01a59c]/10 text-[#01a59c]'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              title={isExpanded ? 'Ocultar respuesta SUNAT' : 'Ver respuesta SUNAT'}
            >
              {isExpanded ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
            </button>
            <RowActionMenu
              title="Opciones"
              menuTitle={`Acciones (${v.serie || ''}-${Number(v.correlativo || 0)})`}
              items={[
                {
                  label: enviarLabel,
                  icon: PaperAirplaneIcon,
                  tone: 'teal',
                  visible: puedeEnviar,
                  onClick: () => {
                    if (isSendingThis || sendingBulk) return
                    handleTransmitirIndividual(v)
                  }
                },
                {
                  label: 'Ver detalle',
                  icon: EyeIcon,
                  tone: 'blue',
                  onClick: () => handleVerDetalle(v)
                },
                {
                  label: 'Reimprimir',
                  icon: PrinterIcon,
                  tone: 'blue',
                  onClick: () => handleReimprimir(v)
                },
                {
                  label: 'Duplicar a Pre-Venta',
                  icon: DocumentDuplicateIcon,
                  tone: 'amber',
                  onClick: () => handleDuplicar(v)
                },
                {
                  label: 'Descargar XML',
                  icon: ArrowDownTrayIcon,
                  tone: 'emerald',
                  visible: estSunat === 'ACEPTADO' && Boolean(v.xml_url),
                  onClick: () => window.open(v.xml_url, '_blank', 'noopener,noreferrer')
                },
                {
                  label: 'Descargar CDR',
                  icon: ArrowDownTrayIcon,
                  tone: 'emerald',
                  visible: estSunat === 'ACEPTADO' && Boolean(v.cdr_url),
                  onClick: () => window.open(v.cdr_url, '_blank', 'noopener,noreferrer')
                },
                {
                  label: 'Consultar CDR Baja',
                  icon: ArrowPathIcon,
                  tone: 'amber',
                  visible: Boolean(v.baja_ticket) && !v.baja_cdr_url,
                  onClick: () => handleConsultarBaja(v)
                },
                {
                  label: 'Comunicación de Baja',
                  icon: XCircleIcon,
                  tone: 'rose',
                  visible: canComunicarBajaPerm && puedeComunicarBaja(v),
                  onClick: () => setBajaModal({ open: true, doc: v, loading: false })
                }
              ]}
            />
          </div>
        )
      },
      size: 90
    },
    {
      id: 'estado_sunat',
      header: 'SUNAT',
      cell: ({ row }) => {
        const estSunat = getEstadoSunat(row.original)
        const badgeClass = BADGE_SUNAT[estSunat] || BADGE_SUNAT.PENDIENTE
        return (
          <div className="space-y-1">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeClass}`}>
              {estSunat}
            </span>
            {row.original.codigo_respuesta_sunat && (
              <p className="text-[10px] text-slate-400">Cód. {row.original.codigo_respuesta_sunat}</p>
            )}
          </div>
        )
      },
      size: 120
    },
    {
      id: 'comprobante',
      header: 'Comprobante',
      cell: ({ row }) => {
        const v = row.original
        return (
          <div>
            <button
              type="button"
              onClick={() => handleVerDetalle(v)}
              className="font-semibold text-[#01a59c] hover:underline text-xs"
            >
              {v.serie || ''}-{Number(v.correlativo || 0)}
            </button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">
              {v.tipo_documento || v.tipo_comprobante_id}
            </p>
          </div>
        )
      },
      size: 130
    },
    {
      accessorKey: 'fecha_emision',
      header: 'Emisión',
      cell: ({ row }) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {formatearFechaHora(row.original.fecha_emision || row.original.created_at, '—')}
        </span>
      ),
      size: 150
    },
    {
      id: 'cliente',
      header: 'Cliente / RUC',
      cell: ({ row }) => {
        const v = row.original
        return (
          <div className="max-w-[240px] truncate">
            <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
              {v.cliente_nombre || 'CLIENTES VARIOS'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {v.cliente_numero_documento || '99999999'}
            </p>
          </div>
        )
      },
      size: 220
    },
    ...(canSeeTotalColumnVentas ? [{
      id: 'total',
      header: 'Total',
      cell: ({ row }) => {
        const v = row.original
        return (
          <div className="text-right font-semibold text-xs text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap">
            {v.moneda || 'PEN'} {Number(v.total || v.total_venta || 0).toFixed(2)}
          </div>
        )
      },
      size: 110
    }] : []),
    ...(canShowPaymentInfo ? [
      {
        accessorKey: 'tipos_pago',
        header: 'Métodos de pago',
        cell: ({ row }) => {
          const esCredito = String(row.original.tipo_pago_id || '') === '2' || row.original.modalidad_pago === 'Crédito'
          const str = row.original.tipos_pago || (esCredito ? 'CREDITO' : 'EFECTIVO')
          const metodos = str.split(',').map(t => t.trim()).filter(Boolean)
          return (
            <div className="flex flex-col items-center gap-0.5">
              {metodos.map((m, idx) => (
                <span
                  key={`${m}-${idx}`}
                  className="h-[18px] inline-flex items-center text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  {m}
                </span>
              ))}
            </div>
          )
        },
        size: 130
      },
      {
        accessorKey: 'montos_pago',
        header: 'Montos de pago',
        cell: ({ row }) => {
          const str = row.original.montos_pago
          const montos = str
            ? str
              .split(',')
              .map(m => parseFloat(m.trim()))
              .filter(num => !isNaN(num))
            : [Number(row.original.total || row.original.total_venta || 0)]
          return (
            <div className="flex flex-col items-center gap-0.5">
              {montos.map((num, idx) => (
                <span
                  key={idx}
                  className="h-[18px] inline-flex items-center text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  S/ {num.toFixed(2)}
                </span>
              ))}
            </div>
          )
        },
        size: 120
      }
    ] : []),
    {
      id: 'respuesta',
      header: 'Respuesta OSE',
      cell: ({ row }) => {
        const v = row.original
        return (
          <div className="text-xs text-slate-600 dark:text-slate-300 max-w-[240px]">
            <p className="truncate">{v.observacion_sunat || 'Pendiente de transmisión'}</p>
            <p className="text-[10px] text-slate-400">Intentos: {v.intentos_envio || 0}</p>
          </div>
        )
      },
      size: 220
    }
  ], [canSeeTotalColumnVentas, canShowPaymentInfo, canComunicarBajaPerm, inFlightDocId, sendingBulk, sunatConfig, handleTransmitirIndividual, handleConsultarBaja, handleDuplicar])

  const renderRespuestaSunatExpandida = useCallback(({ row }) => {
    const doc = row.original
    const estSunat = getEstadoSunat(doc)
    const esAceptado = estSunat === 'ACEPTADO'
    const esObservado = estSunat === 'OBSERVADO'
    const esError = estSunat === 'RECHAZADO' || estSunat === 'ERROR'

    const toneCls = esAceptado
      ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/70 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200'
      : esObservado
        ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
        : esError
          ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/70 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
          : 'bg-slate-50/80 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-700/80 text-slate-600 dark:text-slate-300'

    const mensaje =
      doc.mensaje_sunat ||
      doc.observacion_sunat ||
      (esAceptado
        ? 'Aceptado por SUNAT/OSE sin observaciones.'
        : esObservado
          ? 'Aceptado con observaciones por SUNAT/OSE. Revise el código de observación.'
          : 'Sin respuesta registrada aún (pendiente de envío).')

    return (
      <div className="px-4 py-2">
        <div className={`px-3 py-2 rounded-xl border text-[11px] flex flex-wrap items-center justify-between gap-2 ${toneCls}`}>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className=" font-bold px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/60 border border-current/15">
              Cód. {doc.codigo_respuesta_sunat || (esAceptado ? '0' : '—')}
            </span>
            <span className="font-medium break-words">{mensaje}</span>
            {doc.baja_ticket && (
              <span className=" font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                Ticket Baja: {doc.baja_ticket}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-semibold opacity-80">
              Intentos: {doc.intentos_envio || 0}
            </span>
            {doc.xml_url && (
              <a
                href={doc.xml_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-bold hover:opacity-90"
              >
                XML
              </a>
            )}
            {doc.cdr_url && (
              <a
                href={doc.cdr_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold hover:bg-emerald-700"
              >
                CDR
              </a>
            )}
            {doc.baja_cdr_url && (
              <a
                href={doc.baja_cdr_url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-bold hover:bg-amber-400"
              >
                CDR Baja
              </a>
            )}
          </div>
        </div>
      </div>
    )
  }, [])

  const getRowClassName = useCallback((rowData) => {
    const est = String(rowData.estado || '').toUpperCase()
    if (est === 'ANULADA' || est === 'ANULADO') {
      return 'bg-[#ffcccc] dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 font-medium'
    }
    return ''
  }, [])

  return (
    <div className="p-4 mx-auto space-y-5">
      <PageHeader
        title="Facturación Electrónica (SUNAT)"
        subtitle="Boletas, Facturas, Notas de Crédito y Notas de Débito con seguimiento fiscal SUNAT."
        dateRange={canCambiarFechas ? {
          from: fechaInicio,
          to: fechaFin,
          showPresets: true,
          onChange: ({ from, to }) => {
            setFechaInicio(from)
            setFechaFin(to)
          }
        } : undefined}
        actions={
          <>
            {sunatConfig?.envio_habilitado && pendingSunatDocs.length > 0 && (
              <ToolbarActionButton
                onClick={handleEnviarMasivo}
                icon={PaperAirplaneIcon}
                label={sendingBulk ? `Enviando ${txModal.current}/${txModal.total}` : `Enviar a operador (${pendingSunatDocs.length})`}
                variant="secondary"
                disabled={isLoading || sendingBulk || txModal.open}
              />
            )}
            <RefreshButton
              onClick={handleRefresh}
              loading={isLoading}
              title="Actualizar comprobantes de facturación"
            />
            {canExportarReporte && (
              <ExportExcelButton
                onClick={handleExportExcel}
                disabled={isLoading || documentosVisibles.length === 0}
                label="Excel"
                title="Descargar reporte de Facturación Electrónica en EXCEL"
              />
            )}
          </>
        }
      />

      {sunatConfig?.modo_devops && sunatConfig?.envio_habilitado && (
        <div className="px-4 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 text-xs text-sky-800 dark:text-sky-300 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <InformationCircleIcon className="h-4 w-4 shrink-0" />
            <span>
              <strong>Puente DevOps SUNAT Activo:</strong> Los envíos al OSE usan el perfil emisor de pruebas{' '}
              <span className=" font-bold">{sunatConfig.perfil_devops?.ruc || '—'}</span>
              {sunatConfig.perfil_devops?.razon_social ? ` · ${sunatConfig.perfil_devops.razon_social}` : ''} sin alterar los datos de la empresa.
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-sky-100 dark:bg-sky-900/50 border border-sky-200 dark:border-sky-700">
            {sunatConfig.envio_automatico_activo ? 'Envío Automático' : 'Envío Manual'}
          </span>
        </div>
      )}

      {sunatConfig && !sunatConfig.envio_habilitado && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300">
          <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
          <span>
            <strong>Modo Configuración SUNAT:</strong> El envío real de comprobantes y notas a SUNAT/OSE está desactivado.
          </span>
        </div>
      )}

      {canSeeTotalOnVentas && (
        <KpiSummary
          items={[
            {
              label: 'Total SUNAT',
              value: kpiResumen.total,
              tone: 'default',
              active: filtroEstadoSunat === '',
              onClick: () => toggleEstadoFilter('')
            },
            {
              label: 'Aceptados',
              value: kpiResumen.aceptados,
              tone: 'teal',
              active: filtroEstadoSunat === 'ACEPTADO',
              onClick: () => toggleEstadoFilter('ACEPTADO')
            },
            {
              label: 'Pendientes',
              value: kpiResumen.pendientes,
              tone: 'muted',
              active: filtroEstadoSunat === 'PENDIENTE',
              onClick: () => toggleEstadoFilter('PENDIENTE')
            },
            {
              label: 'Rechazados / Error',
              value: kpiResumen.rechazados,
              tone: 'danger',
              active: filtroEstadoSunat === 'RECHAZADO',
              onClick: () => toggleEstadoFilter('RECHAZADO')
            }
          ]}
        />
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {PILL_TIPOS.map((pill) => {
              const active = filtroTipo === pill.id
              return (
                <ToolbarActionButton
                  key={pill.label}
                  label={pill.label}
                  variant={active ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setFiltroTipo(pill.id)}
                />
              )
            })}
          </div>
          <div className="relative w-full sm:w-72">
            <MagnifyingGlassIcon className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar serie, correlativo, RUC o cliente..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchableSelect
            label="Estado Comercial"
            options={OPCIONES_ESTADO_COMERCIAL}
            value={filtroEstadoComercial}
            onChange={setFiltroEstadoComercial}
            emptyOptionLabel="Todos"
          />
          <SearchableSelect
            label="Estado SUNAT"
            options={OPCIONES_ESTADO_SUNAT}
            value={filtroEstadoSunat}
            onChange={setFiltroEstadoSunat}
            emptyOptionLabel="Todos"
          />
        </div>
      </div>

      {isModalOpen ? (
        <VentaDetalleModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false)
            setSelectedVenta(null)
          }}
          venta={selectedVenta}
          variant="inline"
        />
      ) : (
        <DataTable
          data={documentosVisibles}
          columns={columns}
          pagination={true}
          loading={isLoading}
          getRowClassName={getRowClassName}
          renderExpandedRow={renderRespuestaSunatExpandida}
          onFilteredData={setFilteredDocumentos}
        />
      )}

      <ModalTransmitiendoSunat
        isOpen={txModal.open}
        mode={txModal.mode}
        step={txModal.step}
        current={txModal.current}
        total={txModal.total}
        currentLabel={txModal.label}
      />

      <ModalComunicarBaja
        isOpen={bajaModal.open}
        onClose={() => setBajaModal({ open: false, doc: null, loading: false })}
        documento={bajaModal.doc}
        onConfirm={handleConfirmBaja}
        isLoading={bajaModal.loading}
      />

      <Modal
        isOpen={reprintModal.open}
        onClose={() => {
          if (!reprintModal.loading) setReprintModal({ open: false, doc: null, loading: false })
        }}
        title="Seleccionar formato de impresión"
        variant="modal"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Elige el formato en el que deseas reimprimir el comprobante{' '}
            <strong className=" text-slate-800 dark:text-slate-100">
              {reprintModal.doc ? `${reprintModal.doc.serie || ''}-${Number(reprintModal.doc.correlativo || 0)}` : ''}
            </strong>:
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={reprintModal.loading}
              onClick={() => handleEjecutarReimpresion('ticket')}
              className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:border-[#01a59c] hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <PrinterIcon className="w-7 h-7 text-[#01a59c]" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">Ticket (80mm)</span>
            </button>
            <button
              type="button"
              disabled={reprintModal.loading}
              onClick={() => handleEjecutarReimpresion('a4')}
              className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:border-[#01a59c] hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <DocumentTextIcon className="w-7 h-7 text-[#01a59c]" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">Formato A4</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
