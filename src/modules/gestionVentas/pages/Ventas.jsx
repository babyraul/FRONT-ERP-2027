import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircleIcon,
  XCircleIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import {
  ActionCell,
  ExportExcelButton,
  RefreshButton,
  ViewRowButton,
  PrintRowButton,
  DuplicateRowButton,
  DeleteRowButton
} from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/DateRangeFilter.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import VentaDetalleModal from '../components/VentaDetalleModal.jsx'
import { ventaController } from '../controllers/ventaController.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { printTicketVenta } from '../../../utils/ticketVentaPrint.js'

export default function Ventas() {
  const navigate = useNavigate()
  const { hasPermission, user } = usePermission()

  // Control de permisos RBAC reales sin bypass || true (R163)
  const isAdminVentas = Boolean(
    user?.es_super_admin ||
    (user?.active_acceso?.rol_nivel !== undefined && user?.active_acceso?.rol_nivel !== null && Number(user.active_acceso.rol_nivel) <= 10) ||
    hasPermission('listventas.editar')
  )
  const canSeeTotalOnVentas = isAdminVentas || hasPermission('listventas.ver_totales') || hasPermission('ventas.ver_totales') || hasPermission('canSeeTotalOnVentas')
  const canSeeTotalColumnVentas = isAdminVentas || hasPermission('listventas.ver_columna_total') || hasPermission('ventas.ver_columna_total') || hasPermission('canSeeTotalColumnVentas')
  const canShowPaymentInfo = isAdminVentas || hasPermission('listventas.ver_info_pagos') || hasPermission('ventas.ver_info_pagos') || hasPermission('canShowPaymentInfo')
  const canAnularVenta = isAdminVentas || hasPermission('listventas.anular') || hasPermission('listventas.eliminar') || hasPermission('ventas.anular')

  const [ventas, setVentas] = useState([])
  const [filteredVentas, setFilteredVentas] = useState([])
  const [loading, setLoading] = useState(false)

  // Filtros de fecha (por defecto fecha actual local)
  const [fechaInicio, setFechaInicio] = useState(getTodayStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)

  // Modal de Detalle de Venta
  const [selectedVenta, setSelectedVenta] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Modal de Anulación (R165)
  const [ventaParaAnular, setVentaParaAnular] = useState(null)
  const [isAnularModalOpen, setIsAnularModalOpen] = useState(false)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [anulando, setAnulando] = useState(false)

  // Cargar ventas desde el backend por rango general
  const loadVentas = useCallback(async () => {
    setLoading(true)
    const params = {
      fecha_inicio: fechaInicio || undefined,
      fecha_fin: fechaFin || undefined
    }

    const res = await ventaController.getVentas(params)
    if (res.success && Array.isArray(res.data)) {
      setVentas(res.data)
      setFilteredVentas(res.data)
    } else {
      toast.error('Error al cargar ventas', res.message || 'No se pudieron obtener las ventas.')
    }
    setLoading(false)
  }, [fechaInicio, fechaFin])

  useEffect(() => {
    loadVentas()
  }, [loadVentas])

  const { isLoading, handleRefresh } = useRefresh(loadVentas, loading)

  // Totales reactivos sobre el dataset estrictamente filtrado (R179 - sin fallback engañoso)
  const totales = useMemo(() => {
    const dataset = filteredVentas

    let totalAceptados = 0
    let totalAnulados = 0
    let totalPagado = 0

    dataset.forEach((v) => {
      const estado = String(v.estado || v.estado_venta || '').toUpperCase()
      const totalNum = Number(v.total || v.total_venta || 0)

      if (estado === 'ANULADA' || estado === 'ANULADO') {
        totalAnulados += totalNum
      } else {
        totalAceptados += totalNum
        const cobradoNum = v.monto_cobrado !== undefined && v.monto_cobrado !== null
          ? Number(v.monto_cobrado)
          : (String(v.tipo_pago_id || '') === '2' ? 0 : totalNum)
        totalPagado += cobradoNum
      }
    })

    return {
      totalAceptadosStr: totalAceptados.toFixed(2),
      totalAnuladosStr: totalAnulados.toFixed(2),
      totalPagadoStr: totalPagado.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      cantidadTotal: dataset.length
    }
  }, [filteredVentas])

  // Abrir Modal de Detalle
  const handleVerDetalle = async (venta) => {
    try {
      const res = await ventaController.getVentaById(venta.id)
      if (res.success && res.data) {
        setSelectedVenta(res.data)
      } else {
        setSelectedVenta(venta)
      }
      setIsModalOpen(true)
    } catch {
      setSelectedVenta(venta)
      setIsModalOpen(true)
    }
  }

  // Reimprimir Ticket utilizando utilitario separado
  const handleReimprimir = async (venta) => {
    try {
      const res = await ventaController.getVentaById(venta.id)
      const dataCompleta = res.success && res.data ? res.data : venta
      printTicketVenta(dataCompleta)
    } catch (err) {
      console.error('Error al reimprimir comprobante:', err)
      toast.error('Error al preparar impresión del ticket')
    }
  }

  // Duplicar Venta hacia POS con re-hidratación viva desde catálogo/sucursal (R164 / R177)
  const handleDuplicar = async (venta) => {
    try {
      setLoading(true)
      const res = await ventaController.getVentaById(venta.id)
      if (!res.success || !res.data) {
        setLoading(false)
        toast.error('Error al duplicar', res.message || 'No se pudo obtener el detalle de la venta.')
        return
      }
      const ventaData = res.data
      const rawItems = ventaData.items || []
      const itemsInactivos = []

      const itemsMapped = rawItems
        .filter((it) => {
          const inactivo = it.producto_activo === false || it.presentacion_activo === false
          if (inactivo) itemsInactivos.push(it.producto_nombre || 'Producto')
          return !inactivo
        })
        .map((it) => {
          const prodId = it.producto_id
          const presId = it.presentacion_id || null
          const uniqueId = presId ? `${prodId}-${presId}` : `${prodId}-base`
          const nombreProducto = it.producto_nombre || 'PRODUCTO'
          const nombrePresentacion = it.presentacion_nombre || 'PRINCIPAL'
          const unidadMedidaId = it.unidad_medida_id || 'NIU'
          const precioVigente = Number(it.precio_venta_actual || 0) > 0
            ? Number(it.precio_venta_actual)
            : Number(it.precio_unitario || 0)
          const tributoId = String(it.tipo_tributo_id || it.tipo_afectacion_igv || '10')

          return {
            uniqueId,
            producto_id: prodId,
            presentacion_id: presId,
            nombre_producto: nombreProducto,
            nombre_presentacion: nombrePresentacion,
            nombre_completo: `${nombreProducto} ${nombrePresentacion} ${unidadMedidaId}`.trim().toUpperCase(),
            precio: precioVigente,
            precio_unitario: precioVigente,
            precio_costo: Number(it.precio_costo || 0),
            precio_mayor: Number(it.precio_mayor || 0),
            precio_especial: Number(it.precio_especial || 0),
            cantidad: Number(it.cantidad || 1),
            descuento: Number(it.descuento || 0),
            tarifa: 'menor',
            stock: Number(it.stock_actual_vigente ?? 0),
            codigo: it.producto_codigo || '',
            codigo_barra: it.cod_barra || '',
            unidad_medida_id: unidadMedidaId,
            unidad_medida: unidadMedidaId,
            tipo_afectacion_igv: tributoId,
            tipo_tributo_id: tributoId,
            es_facturable: it.es_facturable !== false && it.es_facturable !== 0,
            es_combo: Boolean(it.es_combo)
          }
        })

      setLoading(false)

      if (itemsMapped.length === 0) {
        toast.error('Sin productos vigentes', 'Los productos de este comprobante están inactivos o fueron dados de baja.')
        return
      }

      if (itemsInactivos.length > 0) {
        toast.warning(
          'Productos inactivos omitidos',
          `Se omitieron ${itemsInactivos.length} producto(s) inactivos: ${itemsInactivos.join(', ')}`
        )
      }

      const nroDocCli = String(ventaData.cliente_numero_documento || '').trim()
      const tipoDocCliInferido = nroDocCli.length === 11 ? '6' : nroDocCli.length === 8 ? '1' : '0'

      navigate('/vender', {
        state: {
          preventaId: null,
          tipoDocumento: String(ventaData.tipo_documento || 'boleta').toLowerCase(),
          cliente: {
            id: ventaData.cliente_id,
            numero_documento: nroDocCli || '99999999',
            nombre_razon_social: ventaData.cliente_nombre || 'VARIOS',
            tipo_documento_id: ventaData.cliente_tipo_documento_id || tipoDocCliInferido
          },
          placa: ventaData.placa || '',
          cartItems: itemsMapped
        }
      })
      toast.success('Venta cargada', 'Los productos se han cargado en el punto de venta para duplicar.')
    } catch (err) {
      setLoading(false)
      console.error('Error al duplicar venta:', err)
      toast.error('Error al duplicar', 'No se pudieron recuperar los productos de la venta.')
    }
  }

  // Abrir Modal de Anulación (R165)
  const handleAbrirAnular = (venta) => {
    setVentaParaAnular(venta)
    setMotivoAnulacion('')
    setIsAnularModalOpen(true)
  }

  const handleConfirmarAnular = async () => {
    if (!ventaParaAnular) return
    const motivo = motivoAnulacion.trim()
    if (motivo.length < 5) {
      toast.warning('Motivo requerido', 'Debe ingresar un motivo de al menos 5 caracteres para anular el comprobante.')
      return
    }
    setAnulando(true)
    const res = await ventaController.anularVenta(ventaParaAnular.id, motivo)
    setAnulando(false)
    if (res.success) {
      toast.success('Comprobante anulado', res.message || 'La venta fue anulada correctamente.')
      setIsAnularModalOpen(false)
      setVentaParaAnular(null)
      loadVentas()
    } else {
      toast.error('Error al anular', res.message || 'No se pudo anular el comprobante.')
    }
  }

  // Exportar a Excel (estrictamente sobre filteredVentas R179 y crédito exacto R178)
  const handleExportExcel = () => {
    const dataset = filteredVentas

    if (dataset.length === 0) {
      toast.error('No hay ventas filtradas para exportar')
      return
    }

    const data = dataset.map((v) => {
      const esCredito = String(v.tipo_pago_id || '') === '2' || v.modalidad_pago === 'Crédito'
      let tiposPagoExcel = ''
      let montosPagoExcel = ''

      if (canShowPaymentInfo) {
        if (v.tipos_pago) {
          tiposPagoExcel = v.tipos_pago.split(',').map(t => t.trim()).join(' - ')
        } else {
          tiposPagoExcel = esCredito ? 'Crédito' : 'Efectivo'
        }

        if (v.montos_pago) {
          montosPagoExcel = v.montos_pago.split(',').map(m => `S/ ${parseFloat(m.trim()).toFixed(2)}`).join(' - ')
        } else if (esCredito) {
          montosPagoExcel = `S/ ${Number(v.monto_cobrado || 0).toFixed(2)}`
        } else {
          montosPagoExcel = `S/ ${Number(v.total || v.total_venta || 0).toFixed(2)}`
        }
      }

      return {
        'Fecha Emisión': v.fecha_emision ? new Date(v.fecha_emision).toLocaleString('es-PE') : (v.created_at || ''),
        'Tipo Comprobante': (v.tipo_documento || v.tipo || '').toUpperCase(),
        'Serie': v.serie || '',
        'Número Comprobante': v.correlativo ? String(v.correlativo).padStart(8, '0') : '',
        'Nro Tipo Documento Cliente': v.cliente_numero_documento || '',
        'Razón Social': v.cliente_nombre || 'VARIOS',
        'Estado': (v.estado || 'EMITIDO').toUpperCase(),
        'SUNAT': String(v.tipo_documento || '').toLowerCase() === 'vale' ? 'INTERNO' : (v.facturado ? 'ACEPTADO' : 'PENDIENTE'),
        'Medios de Pago': tiposPagoExcel,
        'Montos de Pago': montosPagoExcel,
        'Modalidad (Contado/Crédito)': v.modalidad_pago || (esCredito ? 'Crédito' : 'Contado'),
        'Días crédito': v.cant_dias_credito ?? v.cantidad_dias_credito ?? '',
        'Fecha Vencimiento': v.fecha_vencimiento ? new Date(v.fecha_vencimiento).toLocaleDateString('es-PE') : '-',
        'Exportación': Number(v.exportacion || 0).toFixed(2),
        'Gravadas': Number(v.gravadas || 0).toFixed(2),
        'Exoneradas': Number(v.exoneradas || 0).toFixed(2),
        'Inafectas': Number(v.inafectas || 0).toFixed(2),
        'ISC': Number(v.isc || 0).toFixed(2),
        'IGV': Number(v.igv || 0).toFixed(2),
        'ICBPER': Number(v.icbper || 0).toFixed(2),
        'Total': canSeeTotalColumnVentas ? Number(v.total || v.total_venta || 0).toFixed(2) : '',
        'Moneda': v.moneda || 'PEN'
      }
    })

    exportToExcel(data, `ReporteVentas_${fechaInicio}_al_${fechaFin}`, 'Ventas')
  }

  // Columnas de la tabla (descartando completamente campos y columnas de redondeo)
  const columns = useMemo(() => {
    const cols = [
      {
        id: 'acciones',
        header: 'Info',
        cell: ({ row }) => {
          const v = row.original
          const rowIndex = row.index

          let showReimprimir = true
          let showDetalle = canSeeTotalColumnVentas

          if (!canSeeTotalColumnVentas) {
            const fechaV = v.fecha_emision ? toDateStr(new Date(v.fecha_emision)) : ''
            const hoy = getTodayStr()
            showReimprimir = (fechaV === hoy) && (rowIndex < 3)
          }

          const esAnulado = String(v.estado || v.estado_venta || '').toUpperCase().includes('ANULAD')
          const esVale = String(v.tipo_documento || '').toLowerCase() === 'vale'
          const puedeAnular = canAnularVenta && !esAnulado && (esVale || !v.facturado)

          return (
            <ActionCell>
              {showReimprimir && (
                <PrintRowButton
                  onClick={() => handleReimprimir(v)}
                  title="Reimprimir Ticket"
                />
              )}
              {showDetalle && (
                <ViewRowButton
                  onClick={() => handleVerDetalle(v)}
                  title="Ver detalle del comprobante"
                />
              )}
              <DuplicateRowButton
                onClick={() => handleDuplicar(v)}
                title="Duplicar Venta a Pre-Venta"
              />
              {puedeAnular && (
                <DeleteRowButton
                  onClick={() => handleAbrirAnular(v)}
                  title="Anular comprobante"
                />
              )}
            </ActionCell>
          )
        },
        enableColumnFilter: false,
        enableSorting: false
      },
      {
        accessorKey: 'fecha_emision',
        header: 'Fecha',
        cell: ({ row }) => {
          const fechaVal = row.original.fecha_emision || row.original.created_at
          if (!fechaVal) return <span className="text-slate-400">-</span>
          const d = new Date(fechaVal)
          return (
            <span className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {d.toLocaleDateString('es-PE')} {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )
        },
        size: 140
      },
      {
        accessorKey: 'tipo_documento',
        header: 'Tipo Comprobante',
        cell: ({ row }) => {
          const t = String(row.original.tipo_documento || 'boleta').toUpperCase()
          return (
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block text-center whitespace-nowrap">
              {t === 'FACTURA' ? 'Factura' : t === 'BOLETA' ? 'Boleta' : 'Vale'}
            </span>
          )
        },
        size: 120
      },
      {
        id: 'serieCorrelativo',
        accessorFn: (row) => {
          const serie = row.serie ? String(row.serie).toUpperCase() : ''
          const correlativo = row.correlativo
            ? String(row.correlativo).padStart(8, '0')
            : ''
          return serie && correlativo ? `${serie}-${correlativo}` : serie || correlativo || ''
        },
        header: 'Serie / N° Comprobante',
        // Filtro multi-término por coma
        filterFn: (row, columnId, filterValue) => {
          if (!filterValue) return true
          const filtros = filterValue.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
          if (filtros.length === 0) return true
          const rowValue = String(row.getValue(columnId) || '').toLowerCase()
          return filtros.some(f => rowValue.includes(f))
        },
        cell: ({ row }) => {
          const serie = row.original.serie ? String(row.original.serie).toUpperCase() : ''
          const correlativo = row.original.correlativo
            ? String(row.original.correlativo).padStart(8, '0')
            : ''

          if (!serie && !correlativo) {
            return (
              <span className="font-mono text-xs text-slate-400 text-center block">-</span>
            )
          }

          return (
            <span className="font-mono text-xs text-slate-800 dark:text-slate-200 text-center block whitespace-nowrap">
              {serie && <span className="font-bold">{serie}</span>}
              {serie && correlativo && <span className="text-slate-400">-</span>}
              {correlativo && <span>{correlativo}</span>}
            </span>
          )
        },
        size: 140,
      },
      {
        accessorKey: 'placa',
        header: 'Alias',
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-300 text-center block truncate">
            {row.original.placa || '-'}
          </span>
        ),
        size: 100
      },
      {
        accessorKey: 'cliente_nombre',
        header: 'Cliente',
        cell: ({ row }) => (
          <div className="flex flex-col min-w-0">
            <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate" title={row.original.cliente_nombre}>
              {row.original.cliente_nombre || 'VARIOS'}
            </span>
            {row.original.cliente_numero_documento && (
              <span className="text-[10px] font-mono text-slate-400">
                {row.original.cliente_numero_documento}
              </span>
            )}
          </div>
        ),
        size: 200
      },
    ]

    // Columna Total (destacada y con ancho asegurado)
    if (canSeeTotalColumnVentas) {
      cols.push({
        accessorKey: 'total',
        header: 'Total',
        cell: ({ row }) => {
          const val = Number(row.original.total || row.original.total_venta || 0)
          return (
            <div className="text-right font-mono text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap px-1">
              S/ {val.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          )
        },
        size: 130
      })
    }

    cols.push(
      {
        accessorKey: 'modalidad_pago',
        header: 'Tipo de Pago',
        cell: ({ row }) => {
          const esCred = String(row.original.tipo_pago_id || '') === '2' || row.original.modalidad_pago === 'Crédito'
          const estPago = String(row.original.estado_pago || '').toUpperCase()
          return (
            <div className="flex flex-col items-center gap-0.5 whitespace-nowrap">
              <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                {row.original.modalidad_pago || (esCred ? 'Crédito' : 'Contado')}
              </span>
              {esCred && estPago && (
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  {estPago}
                </span>
              )}
            </div>
          )
        },
        size: 120
      },
      {
        accessorKey: 'tipos_pago',
        header: 'Métodos de pago',
        cell: ({ row }) => {
          if (!canShowPaymentInfo) return <span className="text-slate-400">-</span>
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
          if (!canShowPaymentInfo) return <span className="text-slate-400">-</span>
          const str = row.original.montos_pago
          let montos = []
          if (str) {
            montos = str
              .split(',')
              .map(m => parseFloat(m.trim()))
              .filter(num => !isNaN(num))
          } else {
            montos = [Number(row.original.total || 0)]
          }
          return (
            <div className="flex flex-col items-center gap-0.5">
              {montos.map((num, idx) => (
                <span
                  key={idx}
                  className="h-[18px] inline-flex items-center font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  S/ {num.toFixed(2)}
                </span>
              ))}
            </div>
          )
        },
        size: 120
      },
      {
        accessorKey: 'estado',
        header: 'Estado / SUNAT',
        cell: ({ row }) => {
          const est = String(row.original.estado || 'EMITIDO').toUpperCase()
          const esAnulado = est.includes('ANULAD')
          const esVale = String(row.original.tipo_documento || '').toLowerCase() === 'vale'
          const facturado = Boolean(row.original.facturado)
          return (
            <div className="flex flex-col items-center gap-0.5 whitespace-nowrap">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                esAnulado
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              }`}>
                {est}
              </span>
              {!esVale && (
                <span className={`text-[9px] font-semibold uppercase ${
                  facturado ? 'text-teal-600 dark:text-teal-400' : 'text-amber-600 dark:text-amber-400'
                }`}>
                  {facturado ? 'SUNAT OK' : 'SUNAT Pend.'}
                </span>
              )}
            </div>
          )
        },
        size: 120
      },
      {
        accessorKey: 'igv',
        header: 'IGV',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {Number(row.original.igv || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        ),
        size: 90
      },
      {
        accessorKey: 'gravadas',
        header: 'Gravadas',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {Number(row.original.gravadas || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        ),
        size: 100
      },
      {
        accessorKey: 'exoneradas',
        header: 'Exoneradas',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {Number(row.original.exoneradas || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        ),
        size: 100
      },
      {
        accessorKey: 'inafectas',
        header: 'Inafectas',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {Number(row.original.inafectas || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        ),
        size: 100
      },
      {
        accessorKey: 'descuento',
        header: 'Descuento',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {Number(row.original.descuento || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        ),
        size: 95
      }
    )

    return cols
  }, [canSeeTotalColumnVentas, canShowPaymentInfo, canAnularVenta])

  // Resaltado de filas anuladas con fondo rojo claro (RN-08)
  const getRowClassName = useCallback((rowData) => {
    const est = String(rowData.estado || rowData.estado_venta || '').toUpperCase()
    if (est === 'ANULADA' || est === 'ANULADO') {
      return 'bg-[#ffcccc] dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 hover:bg-[#ffb3b3] dark:hover:bg-rose-950/60 font-medium'
    }
    return ''
  }, [])

  return (
    <div className="space-y-6 p-6">
      {/* ── ENCABEZADO Y FILTROS GLOBALES ── */}
      <PageHeader
        title="Reporte de Ventas"
        dateRange={{
          from: fechaInicio,
          to: fechaFin,
          onChange: ({ from, to }) => {
            setFechaInicio(from)
            setFechaFin(to)
          }
        }}
        actions={
          <>
            <RefreshButton
              onClick={handleRefresh}
              loading={isLoading}
              title="Actualizar ventas"
            />
            {canSeeTotalOnVentas && (
              <ExportExcelButton
                onClick={handleExportExcel}
                disabled={isLoading || filteredVentas.length === 0}
                label="Descargar Excel"
                title="Descarga reporte de Ventas en EXCEL"
              />
            )}
          </>
        }
      />

      {/* ── TARJETAS DE RESUMEN DE TOTALES (Sin redondeos) ── */}
      {canSeeTotalOnVentas && (
        <KpiSummary
          items={[
            { label: 'Total Aceptados', value: totales.totalAceptadosStr, prefix: 'S/', tone: 'default' },
            { label: 'Total Anulados', value: totales.totalAnuladosStr, prefix: 'S/', tone: 'danger' },
            { label: 'Total Pagado', value: totales.totalPagadoStr, prefix: 'S/', tone: 'teal' }
          ]}
        />
      )}

      {/* ── CONTENIDO PRINCIPAL: TABLA DIRECTA O PANEL INLINE ── */}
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
          data={ventas}
          columns={columns}
          pagination={true}
          loading={isLoading}
          getRowClassName={getRowClassName}
          onFilteredData={setFilteredVentas}
          emptyMessage="No se encontraron ventas para el rango seleccionado."
        />
      )}

      {/* Modal de Anulación de Comprobante (R165) */}
      <Modal
        isOpen={isAnularModalOpen}
        onClose={() => {
          if (!anulando) {
            setIsAnularModalOpen(false)
            setVentaParaAnular(null)
          }
        }}
        title="Anular Comprobante"
        size="md"
        variant="modal"
        confirmText={anulando ? 'Anulando...' : 'Sí, anular comprobante'}
        cancelText="Cancelar"
        isProcessing={anulando}
        onConfirm={handleConfirmarAnular}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60">
            <ExclamationTriangleIcon className="h-6 w-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
              <p className="font-bold">
                ¿Está seguro de anular {ventaParaAnular?.numero || `${ventaParaAnular?.serie || 'S/N'}-${ventaParaAnular?.correlativo || ''}`}?
              </p>
              <p className="mt-1">
                Esta acción revertirá el stock al inventario de la sucursal y, si fue a crédito sin cobros registrados, anulará la cuenta por cobrar asociada.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Motivo de anulación * <span className="text-[11px] font-normal text-slate-400">(mínimo 5 caracteres)</span>
            </label>
            <textarea
              rows={3}
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              placeholder="Ej. Error en digitación de productos o devolución total del cliente..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
