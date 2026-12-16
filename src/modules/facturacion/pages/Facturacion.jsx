import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DocumentTextIcon,
  PaperAirplaneIcon,
  EyeIcon,
  PrinterIcon,
  DocumentDuplicateIcon,
  ArrowDownTrayIcon,
  XCircleIcon,
  ArrowPathIcon,
  InformationCircleIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import {
  ExportExcelButton,
  RefreshButton,
  ToolbarActionButton
} from '../../../components/ui/ActionButtons.jsx'
import RowActionMenu from '../../../components/ui/RowActionMenu.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import VentaDetalleModal from '../../gestionVentas/components/VentaDetalleModal.jsx'
import { ventaController } from '../../gestionVentas/controllers/ventaController.js'
import { facturacionController } from '../controllers/facturacion.js'
import ModalTransmitiendoSunat from '../components/ModalTransmitiendoSunat.jsx'
import ModalComunicarBaja from '../components/ModalComunicarBaja.jsx'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { printTicketVenta } from '../../../utils/ticketVentaPrint.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

const BADGE_SUNAT = {
  ACEPTADO: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  PENDIENTE: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  ANULACION_PENDIENTE: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  EN_PROCESO: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
  OBSERVADO: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300',
  RECHAZADO: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  ERROR: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
  ANULADO: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  NO_APLICA: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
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

  const [fechaInicio, setFechaInicio] = useState(getTodayStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)
  const [filtroTipo, setFiltroTipo] = useState('')
  const [filtroEstadoSunat, setFiltroEstadoSunat] = useState('')

  const [selectedVenta, setSelectedVenta] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const [txModal, setTxModal] = useState({ open: false, current: 0, total: 1, label: '' })
  const [bajaModal, setBajaModal] = useState({ open: false, doc: null, loading: false })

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
    return documentos.filter((doc) => {
      if (filtroTipo && String(doc.tipo_comprobante_id || '') !== filtroTipo) {
        return false
      }
      if (filtroEstadoSunat) {
        const est = getEstadoSunat(doc)
        if (filtroEstadoSunat === 'PENDIENTE') {
          return est === 'PENDIENTE' || est === 'EN_PROCESO'
        }
        if (filtroEstadoSunat === 'RECHAZADO') {
          return est === 'RECHAZADO' || est === 'ERROR'
        }
        return est === filtroEstadoSunat
      }
      return true
    })
  }, [documentos, filtroTipo, filtroEstadoSunat])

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

  const handleReimprimir = async (venta) => {
    try {
      const res = await ventaController.getVentaById(venta.id)
      printTicketVenta(res.success && res.data ? res.data : venta)
    } catch {
      toast.error('Error al preparar impresión del comprobante')
    }
  }

  const handleDuplicar = async (venta) => {
    try {
      setLoading(true)
      const res = await ventaController.getVentaById(venta.id)
      const ventaData = res.success && res.data ? res.data : venta
      const itemsMapped = (ventaData.items || []).map((it) => ({
        uniqueId: it.presentacion_id ? `${it.producto_id}-${it.presentacion_id}` : `${it.producto_id}-base`,
        producto_id: it.producto_id,
        presentacion_id: it.presentacion_id || null,
        nombre_producto: it.producto_nombre || 'PRODUCTO',
        nombre_presentacion: it.presentacion_nombre || 'UNIDAD',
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
  }

  const handleTransmitirIndividual = async (doc) => {
    const label = `${doc.serie || ''}-${Number(doc.correlativo || 0)}`
    setTxModal({ open: true, current: 1, total: 1, label })
    const res = await facturacionController.transmitirSunat(doc.id)
    setTxModal({ open: false, current: 0, total: 1, label: '' })

    if (res?.modo === 'MODO_INACTIVO') {
      toast.info('Modo Configuración SUNAT', 'El envío al operador está desactivado. Payload generado en consola.')
      console.info('[SUNAT MODO_INACTIVO payload]', res.payload_preview)
      return
    }
    if (res?.success) {
      toast.success('Comprobante transmitido', `${label}: ${res.estado_sunat || 'ACEPTADO'}`)
      loadDocumentos()
    } else {
      toast.error('Error de transmisión SUNAT', res?.message || 'El operador rechazó o no pudo procesar el envío.')
      loadDocumentos()
    }
  }

  const handleEnviarMasivo = async () => {
    if (pendingSunatDocs.length === 0) return
    const total = pendingSunatDocs.length
    for (let i = 0; i < total; i++) {
      const doc = pendingSunatDocs[i]
      const label = `${doc.serie || ''}-${Number(doc.correlativo || 0)}`
      setTxModal({ open: true, current: i + 1, total, label })
      await facturacionController.transmitirSunat(doc.id)
      if (i < total - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    }
    setTxModal({ open: false, current: 0, total: 1, label: '' })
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

  const handleConsultarBaja = async (doc) => {
    const res = await facturacionController.consultarBaja(doc.id)
    if (res?.baja_cdr_url) {
      toast.success('CDR de baja recuperado', `Ticket ${res.ticket}`)
      loadDocumentos()
    } else {
      toast.info('Ticket en proceso', res?.message || 'El CDR de baja aún no está disponible.')
    }
  }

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

        return (
          <RowActionMenu
            title="Opciones"
            menuTitle={`${v.serie || ''}-${Number(v.correlativo || 0)}`}
            items={[
              {
                label: 'Enviar a operador',
                icon: PaperAirplaneIcon,
                tone: 'teal',
                visible: puedeEnviar,
                onClick: () => handleTransmitirIndividual(v)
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
        )
      },
      size: 70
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
  ], [canSeeTotalColumnVentas, canShowPaymentInfo, canComunicarBajaPerm])

  const getRowClassName = useCallback((rowData) => {
    const est = String(rowData.estado || '').toUpperCase()
    if (est === 'ANULADA' || est === 'ANULADO') {
      return 'bg-[#ffcccc] dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 font-medium'
    }
    return ''
  }, [])

  return (
    <div className="space-y-5 p-6">
      <PageHeader
        title="Facturación Electrónica"
        subtitle="Transmisión, seguimiento y bajas de comprobantes ante SUNAT / OSE"
        icon={DocumentTextIcon}
        dateRange={canCambiarFechas ? {
          from: fechaInicio,
          to: fechaFin,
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
                label={`Enviar a operador (${pendingSunatDocs.length})`}
                variant="secondary"
                disabled={isLoading}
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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/80 dark:border-blue-800/60 dark:bg-blue-950/30 px-4 py-2.5 text-xs text-blue-800 dark:text-blue-200">
          <div className="flex items-center gap-2">
            <InformationCircleIcon className="h-4 w-4 shrink-0" />
            <span>
              <strong>Puente DevOps SUNAT Activo</strong> — Emisor demo: {sunatConfig.perfil_devops?.ruc} ({sunatConfig.perfil_devops?.razon_social || 'DevOps'})
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 font-semibold">
            {sunatConfig.envio_automatico_activo ? 'Envío Automático' : 'Envío Manual'}
          </span>
        </div>
      )}

      {sunatConfig && !sunatConfig.envio_habilitado && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 dark:border-amber-800/60 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
          <span>
            <strong>Modo Configuración SUNAT</strong> — El envío real al operador OSE está desactivado.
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
          onFilteredData={setFilteredDocumentos}
        />
      )}

      <ModalTransmitiendoSunat
        isOpen={txModal.open}
        onClose={() => {}}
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
    </div>
  )
}
