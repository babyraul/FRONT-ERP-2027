import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowsRightLeftIcon,
  ArrowUturnLeftIcon,
  CheckBadgeIcon,
  CheckCircleIcon,
  ClipboardDocumentCheckIcon,
  DocumentArrowDownIcon,
  ExclamationTriangleIcon,
  MinusCircleIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PrinterIcon,
  TrashIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import Can from '../../../components/ui/Can.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import RowActionMenu from '../../../components/ui/RowActionMenu.jsx'
import { ExportExcelButton, NewButton, RefreshButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { usePermission } from '../../../hooks/usePermission'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { useAuthStore } from '../../../store/useAuthStore'
import { toast } from '../../../utils/toast'
import { cajaController } from '../../caja/controllers/caja'
import { movalmacenController } from '../controllers/movalmacen'
import MovimientoIngresoModal from '../components/MovimientoIngresoModal.jsx'
import MovimientoSalidaModal from '../components/MovimientoSalidaModal.jsx'
import MovimientoTransferenciaModal from '../components/MovimientoTransferenciaModal.jsx'
import RecepcionTransitoModal from '../components/RecepcionTransitoModal.jsx'
import CreditFormModal from '../components/CreditFormModal.jsx'
import {
  exportarExcelMovimientos,
  imprimirPdfMovimiento,
  imprimirTicketMovimiento
} from '../utils/movimientoPrint'

const ESTADOS_FILTRO = ['Todos', 'Sin procesar', 'En transito', 'Procesado', 'Anulado']

export default function MovimientosAlmacen() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore((s) => s.user)
  const { hasPermission, hasConfig } = usePermission()

  const today = getTodayStr()
  const [dateRange, setDateRange] = useState({ from: today, to: today })
  const [almacenId, setAlmacenId] = useState('')
  const [estadoFilter, setEstadoFilter] = useState('Todos')
  const [items, setItems] = useState([])
  const [catalogos, setCatalogos] = useState({
    almacenes: [],
    almacenesEmpresa: [],
    tiposTransaccion: [],
    notasEgreso: [],
    ordenesCompra: []
  })
  const [loading, setLoading] = useState(false)
  const [cajaBloqueada, setCajaBloqueada] = useState(false)

  const [ingresoPanel, setIngresoPanel] = useState({ open: false, id: null, sire: null })
  const [salidaPanel, setSalidaPanel] = useState({ open: false, id: null })
  const [transferenciaPanel, setTransferenciaPanel] = useState({ open: false, id: null })
  const [recepcionModal, setRecepcionModal] = useState({ open: false, id: null })
  const [creditModal, setCreditModal] = useState({ open: false, mov: null, total: 0 })
  const [auditoriaState, setAuditoriaState] = useState({ mov: null, rows: [], loading: false })
  const [movAAnular, setMovAAnular] = useState(null)
  const [isAnulando, setIsAnulando] = useState(false)
  const [egresoConfirmMov, setEgresoConfirmMov] = useState(null)
  const [isProcesandoEgreso, setIsProcesandoEgreso] = useState(false)
  const [despachoConfirmMov, setDespachoConfirmMov] = useState(null)
  const [isDespachando, setIsDespachando] = useState(false)
  const [revertirConfirmMov, setRevertirConfirmMov] = useState(null)
  const [motivoReversion, setMotivoReversion] = useState('')
  const [isRevirtiendo, setIsRevirtiendo] = useState(false)

  const validarCajaYAbrir = useCallback(
    async (tipo, sire = null) => {
      const res = await cajaController.getTurnoActivo()
      const turno = res?.data
      if (!res.success || !turno || String(turno.fecha_apertura || '').slice(0, 10) !== today) {
        setCajaBloqueada(true)
        return
      }
      if (tipo === 1) {
        setIngresoPanel({ open: true, id: null, sire })
      } else {
        setSalidaPanel({ open: true, id: null })
      }
    },
    [today]
  )

  const loadAll = useCallback(async () => {
    setLoading(true)
    const [listRes, catRes] = await Promise.all([
      movalmacenController.getAll({
        desde: dateRange.from,
        hasta: dateRange.to,
        almacen_id: almacenId || undefined
      }),
      movalmacenController.getCatalogos()
    ])
    setLoading(false)

    if (listRes.success) {
      setItems(listRes.items)
    } else {
      toast.error('Error', listRes.message)
    }
    if (catRes.success) setCatalogos(catRes.data)
  }, [dateRange.from, dateRange.to, almacenId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const { isLoading, handleRefresh } = useRefresh(loadAll, loading)

  useEffect(() => {
    const deepId = searchParams.get('id')
    if (!deepId) return

    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('id')
    setSearchParams(nextParams, { replace: true })

    movalmacenController.getById(deepId).then((res) => {
      if (!res.success || !res.data?.movimiento) return
      const mov = res.data.movimiento
      if (mov.estado === 'En transito') {
        setRecepcionModal({ open: true, id: mov.id })
      } else if (mov.id_almacen_origen) {
        setTransferenciaPanel({ open: true, id: mov.id })
      } else if (mov.tipo_movimiento === 1) {
        setIngresoPanel({ open: true, id: mov.id, sire: null })
      } else {
        setSalidaPanel({ open: true, id: mov.id })
      }
    })
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (!location.state?.compraDelaSunat && !location.state?.compraId) return
    const stateSnapshot = location.state
    navigate('.', { replace: true, state: null })

    if (stateSnapshot.compraDelaSunat) {
      validarCajaYAbrir(1, stateSnapshot.compraDelaSunat)
    } else if (stateSnapshot.compraId) {
      cajaController.getTurnoActivo().then(async (turnoRes) => {
        const turno = turnoRes?.data
        if (!turnoRes.success || !turno || String(turno.fecha_apertura || '').slice(0, 10) !== today) {
          setCajaBloqueada(true)
          return
        }
        const res = await movalmacenController.createDesdeCompra(stateSnapshot.compraId)
        if (!res.success) return toast.error('Error', res.message)
        loadAll()
        setIngresoPanel({ open: true, id: res.data.id, sire: null })
      })
    }
  }, [location.state, navigate, today, validarCajaYAbrir, loadAll])

  const kpis = useMemo(() => {
    let sinProcesar = 0
    let enTransito = 0
    let procesados = 0
    for (const m of items) {
      if (m.estado === 'Sin procesar') sinProcesar += 1
      else if (m.estado === 'En transito') enTransito += 1
      else if (m.estado === 'Procesado') procesados += 1
    }
    return { total: items.length, sinProcesar, enTransito, procesados }
  }, [items])

  const filteredItems = useMemo(() => {
    if (estadoFilter === 'Todos') return items
    return items.filter((m) => m.estado === estadoFilter)
  }, [items, estadoFilter])

  const handleOpenAuditoria = async (mov) => {
    setAuditoriaState({ mov, rows: [], loading: true })
    const res = await movalmacenController.getAuditoria(mov.id)
    if (!res.success) {
      toast.error('Error', res.message)
      setAuditoriaState({ mov: null, rows: [], loading: false })
      return
    }
    setAuditoriaState({ mov, rows: res.data || [], loading: false })
  }

  const handleConfirmarAnulacion = async () => {
    if (!movAAnular) return
    setIsAnulando(true)
    const res = await movalmacenController.anular(movAAnular.id)
    setIsAnulando(false)
    if (!res.success) return toast.error('Error', res.message)
    toast.success('Movimiento anulado', 'El movimiento fue anulado correctamente.')
    setMovAAnular(null)
    loadAll()
  }

  const handleConfirmarProcesarEgreso = async () => {
    if (!egresoConfirmMov) return
    setIsProcesandoEgreso(true)
    const res = await movalmacenController.procesar(egresoConfirmMov.id, { id_tipo_pago: '12' })
    setIsProcesandoEgreso(false)
    if (!res.success) return toast.error('Error', res.message)
    toast.success('Salida procesada', 'El stock del almacén fue actualizado correctamente.')
    setEgresoConfirmMov(null)
    loadAll()
    if (res.data) handleOpenAuditoria(res.data)
  }

  const handleConfirmarDespacho = async () => {
    if (!despachoConfirmMov) return
    setIsDespachando(true)
    const res = await movalmacenController.despachar(despachoConfirmMov.id)
    setIsDespachando(false)
    if (!res.success) return toast.error('Error al despachar', res.message)
    const movResult = res.data
    toast.success(
      movResult?.estado === 'En transito' ? 'Transferencia en tránsito' : 'Transferencia completada',
      movResult?.estado === 'En transito'
        ? 'El stock salió del almacén origen y quedó pendiente de recepción en destino.'
        : 'Transferencia intra-sucursal aplicada directamente en ambos almacenes.'
    )
    setDespachoConfirmMov(null)
    loadAll()
    if (movResult?.estado === 'Procesado') handleOpenAuditoria(movResult)
  }

  const handleConfirmarReversion = async () => {
    if (!revertirConfirmMov) return
    if (!motivoReversion.trim()) {
      return toast.error('Motivo obligatorio', 'Debe ingresar el motivo para revertir la transferencia en tránsito.')
    }
    setIsRevirtiendo(true)
    const res = await movalmacenController.revertirTransito(revertirConfirmMov.id, {
      motivo: motivoReversion.trim()
    })
    setIsRevirtiendo(false)
    if (!res.success) return toast.error('Error al revertir', res.message)
    toast.success('Tránsito revertido', 'El stock y lotes fueron restaurados al almacén origen.')
    setRevertirConfirmMov(null)
    setMotivoReversion('')
    loadAll()
  }

  const handlePrint = async (mov, mode = 'ticket') => {
    const res = await movalmacenController.getById(mov.id)
    if (!res.success) return toast.error('Error', res.message)
    const payload = {
      movimiento: res.data.movimiento,
      detalles: res.data.detalles,
      empresa: { razon_social: user?.active_acceso?.empresa_nombre },
      configs: {
        setPrices: hasConfig('MOV_ALMACEN_TICKET_PRECIOS'),
        movAlmacenJustPrecioVenta: hasConfig('MOV_ALMACEN_SOLO_PRECIO_VENTA'),
        showSalePriceOnNotaEgreso: hasConfig('MOV_ALMACEN_PRECIO_VENTA_NOTA_EGRESO')
      }
    }
    if (mode === 'pdf') imprimirPdfMovimiento(payload)
    else imprimirTicketMovimiento(payload)
  }

  const canRecepcionar = hasPermission('movalmacen.aprobar') || hasPermission('movalmacen.procesar')
  const canRevertirTransito = hasPermission('movalmacen.aprobar') || hasPermission('movalmacen.eliminar')

  const columns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        cell: ({ row }) => {
          const m = row.original
          const procesado = m.estado === 'Procesado'
          const enTransito = m.estado === 'En transito'
          const anulado = m.estado === 'Anulado'
          const sinProcesar = m.estado === 'Sin procesar'
          const esTransferencia = Boolean(m.id_almacen_origen)

          const actions = [
            {
              label: procesado || enTransito ? 'Ver Detalle' : 'Editar',
              icon: PencilSquareIcon,
              tone: 'blue',
              visible: !anulado && (procesado || enTransito || hasPermission('movalmacen.editar')),
              onClick: () =>
                esTransferencia
                  ? setTransferenciaPanel({ open: true, id: m.id })
                  : m.tipo_movimiento === 1
                    ? setIngresoPanel({ open: true, id: m.id, sire: null })
                    : setSalidaPanel({ open: true, id: m.id })
            },
            {
              label: 'Recepcionar',
              icon: CheckBadgeIcon,
              tone: 'emerald',
              visible: enTransito && canRecepcionar,
              onClick: () => setRecepcionModal({ open: true, id: m.id })
            },
            {
              label: 'Revertir tránsito',
              icon: ArrowUturnLeftIcon,
              tone: 'rose',
              visible: enTransito && canRevertirTransito,
              onClick: () => {
                setMotivoReversion('')
                setRevertirConfirmMov(m)
              }
            },
            { label: 'Descargar PDF A4', icon: DocumentArrowDownIcon, tone: 'teal', visible: !anulado, onClick: () => handlePrint(m, 'pdf') },
            { label: 'Ticket 80mm', icon: PrinterIcon, tone: 'amber', visible: !anulado, onClick: () => handlePrint(m, 'ticket') },
            { label: 'Auditar', icon: ClipboardDocumentCheckIcon, tone: 'emerald', visible: procesado, onClick: () => handleOpenAuditoria(m) },
            {
              label: 'Anular',
              icon: TrashIcon,
              tone: 'rose',
              visible: sinProcesar && hasPermission('movalmacen.eliminar'),
              onClick: () => setMovAAnular(m)
            }
          ]
          return <RowActionMenu items={actions} />
        }
      },
      {
        id: 'procesar',
        header: 'Procesar',
        cell: ({ row }) => {
          const m = row.original
          const sinProcesar = m.estado === 'Sin procesar'
          const enTransito = m.estado === 'En transito'
          const esTransferencia = Boolean(m.id_almacen_origen)
          const tieneProductos = Number(m.cant_movs || 0) > 0
          const tienePermiso = hasPermission('movalmacen.procesar')
          const puedeProcesar = sinProcesar && tieneProductos && tienePermiso

          if (enTransito) {
            if (!canRecepcionar) {
              return (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  En tránsito
                </span>
              )
            }
            return (
              <button
                type="button"
                title="Confirmar recepción de mercadería en destino"
                onClick={() => setRecepcionModal({ open: true, id: m.id })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60 dark:hover:bg-indigo-900/50 cursor-pointer"
              >
                <CheckBadgeIcon className="h-4 w-4" />
                <span>Recepcionar</span>
              </button>
            )
          }

          if (!sinProcesar) {
            return (
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {m.estado === 'Procesado' ? 'Procesado' : '-'}
              </span>
            )
          }

          const titleMsg = !tienePermiso
            ? 'No tiene permiso para procesar movimientos'
            : !tieneProductos
              ? 'Agregue al menos un producto guardado para poder procesar'
              : esTransferencia
                ? 'Despachar transferencia desde almacén origen'
                : 'Validar y procesar movimiento'

          return (
            <button
              type="button"
              disabled={!puedeProcesar}
              title={titleMsg}
              onClick={() => {
                if (esTransferencia) {
                  setDespachoConfirmMov(m)
                } else if (m.tipo_movimiento === 1) {
                  setCreditModal({ open: true, mov: m, total: m.total })
                } else {
                  setEgresoConfirmMov(m)
                }
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                puedeProcesar
                  ? esTransferencia
                    ? 'bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60 cursor-pointer'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-emerald-900/50 cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-500 dark:border-slate-700 cursor-not-allowed opacity-70'
              }`}
            >
              {esTransferencia ? <PaperAirplaneIcon className="h-4 w-4" /> : <CheckCircleIcon className="h-4 w-4" />}
              <span>{esTransferencia ? 'Despachar' : 'Procesar'}</span>
            </button>
          )
        }
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ row }) => {
          const est = row.original.estado
          const badgeCls =
            est === 'Procesado'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
              : est === 'En transito'
                ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300'
                : est === 'Anulado'
                  ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
          return <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${badgeCls}`}>{est}</span>
        }
      },
      {
        accessorKey: 'tipo_movimiento',
        header: 'Tipo',
        cell: ({ row }) => {
          const m = row.original
          if (m.id_almacen_origen) {
            return <span className="font-bold text-indigo-600 dark:text-indigo-400">Transferencia</span>
          }
          return (
            <span className={`font-bold ${m.tipo_movimiento === 1 ? 'text-[#01a59c]' : 'text-amber-600 dark:text-amber-400'}`}>
              {m.tipo_movimiento === 1 ? 'Ingreso' : 'Salida'}
            </span>
          )
        }
      },
      { accessorKey: 'numero', header: 'Código' },
      { accessorKey: 'fecha_movimiento', header: 'Fecha Mov.', cell: ({ row }) => String(row.original.fecha_movimiento || '').slice(0, 10) },
      { accessorKey: 'nro_documento_sunat', header: 'Nro. Doc.', cell: ({ row }) => row.original.nro_documento_sunat || '-' },
      { accessorKey: 'tipo_comprobante_desc', header: 'Tipo Doc.' },
      {
        accessorKey: 'proveedor_nombre',
        header: 'Proveedor / Ruta',
        cell: ({ row }) => {
          const m = row.original
          if (m.id_almacen_origen) {
            return (
              <span className="font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                {m.almacen_origen_nombre || 'Origen'} → {m.almacen_destino_nombre || 'Destino'}
              </span>
            )
          }
          return m.proveedor_nombre || '-'
        }
      },
      { accessorKey: 'total_inafectos', header: 'Inafectas', cell: ({ row }) => Number(row.original.total_inafectos || 0).toFixed(2) },
      { accessorKey: 'total_exoneradas', header: 'Exoneradas', cell: ({ row }) => Number(row.original.total_exoneradas || 0).toFixed(2) },
      { accessorKey: 'total', header: 'Total', cell: ({ row }) => <span className="font-bold">{Number(row.original.total || 0).toFixed(2)}</span> },
      { accessorKey: 'tipo_pago_desc', header: 'Tipo Pago', cell: ({ row }) => row.original.tipo_pago_desc || '-' },
      { accessorKey: 'observacion', header: 'Descripción' }
    ],
    [hasPermission, canRecepcionar, canRevertirTransito]
  )

  const hasInlineModalOpen = Boolean(
    ingresoPanel.open || salidaPanel.open || transferenciaPanel.open || auditoriaState.mov
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Movimientos de Almacén"
        dateRange={{ from: dateRange.from, to: dateRange.to, onChange: setDateRange }}
        centerContent={
          hasPermission('movalmacen.filtrar_sucursal') && (
            <div className="w-60">
              <SearchableSelect
                emptyOptionLabel="Todos los almacenes"
                options={(catalogos.almacenes || []).map((a) => ({
                  value: a.id,
                  label: a.nombre,
                  sublabel: a.abastecimiento ? 'Lotes' : ''
                }))}
                value={almacenId}
                onChange={setAlmacenId}
                placeholder="Todos los almacenes"
              />
            </div>
          )
        }
        actions={
          <>
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar movimientos de almacén" />
            <Can I="ver" a="movalmacen">
              <ExportExcelButton
                onClick={() => exportarExcelMovimientos(filteredItems)}
                disabled={isLoading || filteredItems.length === 0}
                label="Excel"
                title="Exportar movimientos de almacén a Excel"
              />
            </Can>
            <Can I="crear" a="movalmacen">
              <button
                type="button"
                onClick={() => setTransferenciaPanel({ open: true, id: null })}
                title="Registrar transferencia entre almacenes"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors cursor-pointer"
              >
                <ArrowsRightLeftIcon className="h-4 w-4" />
                Transferir
              </button>
              <button
                type="button"
                onClick={() => validarCajaYAbrir(2)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
              >
                <MinusCircleIcon className="h-4 w-4" />
                Registrar salida
              </button>
              <NewButton
                onClick={() => validarCajaYAbrir(1)}
                label="Registrar ingreso"
                title="Registrar ingreso de inventario"
              />
            </Can>
          </>
        }
      />

      {!hasInlineModalOpen && (
        <>
          <KpiSummary
            items={[
              {
                label: 'Total movimientos',
                value: kpis.total,
                tone: 'default',
                active: estadoFilter === 'Todos',
                onClick: () => setEstadoFilter('Todos')
              },
              {
                label: 'Sin procesar',
                value: kpis.sinProcesar,
                tone: 'danger',
                active: estadoFilter === 'Sin procesar',
                onClick: () => setEstadoFilter((prev) => (prev === 'Sin procesar' ? 'Todos' : 'Sin procesar'))
              },
              {
                label: 'En tránsito',
                value: kpis.enTransito,
                color: 'text-indigo-700 dark:text-indigo-400',
                active: estadoFilter === 'En transito',
                onClick: () => setEstadoFilter((prev) => (prev === 'En transito' ? 'Todos' : 'En transito'))
              },
              {
                label: 'Procesados',
                value: kpis.procesados,
                tone: 'teal',
                active: estadoFilter === 'Procesado',
                onClick: () => setEstadoFilter((prev) => (prev === 'Procesado' ? 'Todos' : 'Procesado'))
              }
            ]}
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {ESTADOS_FILTRO.map((est) => {
              const active = estadoFilter === est
              return (
                <button
                  key={est}
                  type="button"
                  onClick={() => setEstadoFilter(est)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#01a59c] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {est}
                </button>
              )
            })}
          </div>
        </>
      )}

      {ingresoPanel.open ? (
        <MovimientoIngresoModal
          isOpen={ingresoPanel.open}
          onClose={() => setIngresoPanel({ open: false, id: null, sire: null })}
          movimientoId={ingresoPanel.id}
          almacenId={almacenId}
          catalogos={catalogos}
          initialSire={ingresoPanel.sire}
          variant="inline"
          onSaved={loadAll}
        />
      ) : salidaPanel.open ? (
        <MovimientoSalidaModal
          isOpen={salidaPanel.open}
          onClose={() => setSalidaPanel({ open: false, id: null })}
          movimientoId={salidaPanel.id}
          almacenId={almacenId}
          catalogos={catalogos}
          variant="inline"
          onSaved={loadAll}
        />
      ) : transferenciaPanel.open ? (
        <MovimientoTransferenciaModal
          isOpen={transferenciaPanel.open}
          onClose={() => setTransferenciaPanel({ open: false, id: null })}
          movimientoId={transferenciaPanel.id}
          almacenId={almacenId}
          catalogos={catalogos}
          canProcesar={hasPermission('movalmacen.procesar')}
          variant="inline"
          onSaved={loadAll}
          onRequestDespachar={(mov) => setDespachoConfirmMov(mov)}
        />
      ) : auditoriaState.mov ? (
        <Modal
          isOpen={Boolean(auditoriaState.mov)}
          onClose={() => setAuditoriaState({ mov: null, rows: [], loading: false })}
          title="Auditoría de Stock del Movimiento"
          subtitle={`Movimiento: ${auditoriaState.mov?.nro_documento_sunat || auditoriaState.mov?.numero || '-'}`}
          size="5xl"
          variant="inline"
          hideConfirm
          cancelText="Volver"
        >
          <div className="space-y-4">
            {(() => {
              const head = auditoriaState.rows[0] || {}
              const mov = auditoriaState.mov || {}
              const esIngreso = (head.tipo_movimiento ?? mov.tipo_movimiento) === 1
              const esTransferencia = Boolean(mov.id_almacen_origen)
              const fechaProc = head.fecha_procesamiento || mov.updated_at || head.created_at
              return (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                  <div>
                    <span className="text-slate-400 block">Tipo / Documento</span>
                    <span className={`font-bold ${esTransferencia ? 'text-indigo-600 dark:text-indigo-400' : esIngreso ? 'text-[#01a59c]' : 'text-amber-600 dark:text-amber-400'}`}>
                      {esTransferencia ? 'Transferencia' : esIngreso ? 'Ingreso' : 'Salida'}
                    </span>{' '}
                    <span className="font-semibold text-slate-800 dark:text-white">
                      · {head.numero_documento || mov.nro_documento_sunat || mov.numero || '-'}
                    </span>
                    <span className="block text-[11px] text-slate-500">{head.tipo_comprobante_desc || mov.tipo_comprobante_desc || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">{esTransferencia ? 'Ruta' : 'Almacén / Proveedor'}</span>
                    <span className="font-bold text-slate-800 dark:text-white block truncate">
                      {esTransferencia
                        ? `${mov.almacen_origen_nombre || '-'} → ${mov.almacen_destino_nombre || '-'}`
                        : head.almacen_nombre || mov.almacen_nombre || '-'}
                    </span>
                    <span className="text-[11px] text-slate-500 block truncate">
                      {esTransferencia
                        ? 'Transferencia interna'
                        : `${head.proveedor_nombre || mov.proveedor_nombre || '-'}${head.proveedor_ruc ? ` (${head.proveedor_ruc})` : ''}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Fechas</span>
                    <span className="font-semibold text-slate-800 dark:text-white block">
                      Mov: {String(head.fecha_movimiento || mov.fecha_movimiento || '').slice(0, 10) || '-'}
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      Proc: {fechaProc ? String(fechaProc).replace('T', ' ').slice(0, 19) : '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Responsables</span>
                    <span className="font-semibold text-slate-800 dark:text-white block truncate">
                      Reg: {head.usuario_creador_nombre || '-'}
                    </span>
                    <span className="text-[11px] text-slate-500 block truncate">
                      Aprob: {head.usuario_aprobador_nombre || '-'}
                    </span>
                  </div>
                  {(head.observacion || mov.observacion) && (
                    <div className="col-span-2 md:col-span-4 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-600 dark:text-slate-300">
                      <span className="font-bold text-slate-500">Glosa:</span> {head.observacion || mov.observacion}
                    </div>
                  )}
                </div>
              )
            })()}

            <div className="table-container max-h-[55vh] overflow-auto">
              <table className="w-full text-xs">
                <thead className="table-thead">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Producto / Presentación</th>
                    <th className="px-3 py-2.5 text-left">Transacción</th>
                    <th className="px-3 py-2.5 text-left">Lote / F. Venc.</th>
                    <th className="px-3 py-2.5 text-right">Cant. Mov.</th>
                    <th className="px-3 py-2.5 text-right">Stock Anterior</th>
                    <th className="px-3 py-2.5 text-right">Variación</th>
                    <th className="px-3 py-2.5 text-right">Stock Actual</th>
                    <th className="px-3 py-2.5 text-right">Grabado</th>
                    <th className="px-3 py-2.5 text-right">Costo / Total</th>
                    <th className="px-3 py-2.5 text-left">Registro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {auditoriaState.loading ? (
                    <tr><td colSpan={10} className="px-3 py-6 text-center text-slate-500">Cargando auditoría...</td></tr>
                  ) : auditoriaState.rows.length === 0 ? (
                    <tr><td colSpan={10} className="px-3 py-6 text-center text-slate-500">Sin registros de auditoría.</td></tr>
                  ) : (
                    auditoriaState.rows.map((r) => {
                      const mod = Number(r.cantidad_modificada || 0)
                      return (
                        <tr key={r.id} className="odd:bg-white/70 even:bg-slate-50/80 dark:odd:bg-slate-900/40 dark:even:bg-slate-800/40">
                          <td className="px-3 py-2">
                            <span className="font-bold text-slate-800 dark:text-white block">{r.producto_nombre || '-'}</span>
                            <span className="text-[11px] text-slate-500 block">
                              {r.producto_codigo ? `${r.producto_codigo} · ` : ''}
                              {r.presentacion_nombre || '-'}
                              {r.multiplica_por && Number(r.multiplica_por) > 1 ? ` (x${r.multiplica_por})` : ''}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300 font-medium">{r.tipo_transaccion_nombre || '-'}</td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                            {r.codigo_lote ? (
                              <>
                                <span className="font-semibold block">{r.codigo_lote}</span>
                                {r.fecha_vencimiento && (
                                  <span className="text-[11px] text-slate-400">{String(r.fecha_vencimiento).slice(0, 10)}</span>
                                )}
                              </>
                            ) : '-'}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">{Number(r.cantidad_movimiento || 0)}</td>
                          <td className="px-3 py-2 text-right">{Number(r.cantidad_anterior || 0)}</td>
                          <td className={`px-3 py-2 text-right font-bold ${mod >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {mod >= 0 ? `+${mod}` : mod}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">{Number(r.cantidad_actual || 0)}</td>
                          <td className="px-3 py-2 text-right font-bold text-[#01a59c] dark:text-teal-400">{Number(r.cantidad_grabada || 0)}</td>
                          <td className="px-3 py-2 text-right">
                            <span className="block">S/ {Number(r.precio_costo || 0).toFixed(2)}</span>
                            <span className="text-[11px] text-slate-400 block">Tot: S/ {Number(r.total_linea || 0).toFixed(2)}</span>
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-500 whitespace-nowrap">
                            {r.created_at ? String(r.created_at).replace('T', ' ').slice(0, 19) : '-'}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      ) : (
        <DataTable
          data={filteredItems}
          columns={columns}
          pagination={true}
          loading={isLoading}
          emptyMessage="No se encontraron movimientos de almacén para el rango seleccionado."
        />
      )}

      <RecepcionTransitoModal
        isOpen={recepcionModal.open}
        onClose={() => setRecepcionModal({ open: false, id: null })}
        movimientoId={recepcionModal.id}
        onSuccess={loadAll}
      />

      <Modal
        isOpen={cajaBloqueada}
        onClose={() => setCajaBloqueada(false)}
        title="Aviso de apertura de caja"
        size="md"
        variant="modal"
        confirmText="Ir a caja"
        onConfirm={() => navigate('/cajas')}
        cancelText="Cerrar"
      >
        <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50">
          <ExclamationTriangleIcon className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
            El turno de caja se encuentra cerrado o corresponde a una fecha anterior a hoy. Para registrar ingresos o salidas de almacén, primero aperture la caja del día.
          </p>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(movAAnular)}
        onClose={() => !isAnulando && setMovAAnular(null)}
        title="Confirmar Anulación de Movimiento"
        size="md"
        variant="modal"
        confirmText={isAnulando ? 'Anulando...' : 'Sí, anular'}
        cancelText="Cancelar"
        isProcessing={isAnulando}
        onConfirm={handleConfirmarAnulacion}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50">
            <ExclamationTriangleIcon className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              <p className="font-bold">¿Está seguro de anular este movimiento de almacén?</p>
              <p className="mt-1">El registro pasará a estado Anulado y no podrá modificarse ni procesarse.</p>
            </div>
          </div>
          {movAAnular && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div><span className="text-slate-400">Documento:</span> <strong>{movAAnular.nro_documento_sunat || movAAnular.numero}</strong></div>
              <div>
                <span className="text-slate-400">{movAAnular.id_almacen_origen ? 'Ruta:' : 'Proveedor:'}</span>{' '}
                <strong>
                  {movAAnular.id_almacen_origen
                    ? `${movAAnular.almacen_origen_nombre || '-'} → ${movAAnular.almacen_destino_nombre || '-'}`
                    : movAAnular.proveedor_nombre || '-'}
                </strong>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(egresoConfirmMov)}
        onClose={() => !isProcesandoEgreso && setEgresoConfirmMov(null)}
        title="Confirmar Procesamiento de Salida"
        size="md"
        variant="modal"
        confirmText={isProcesandoEgreso ? 'Procesando...' : 'Sí, procesar salida'}
        cancelText="Cancelar"
        isProcessing={isProcesandoEgreso}
        onConfirm={handleConfirmarProcesarEgreso}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50">
            <ExclamationTriangleIcon className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              <p className="font-bold">¿Está seguro de confirmar y procesar esta salida de almacén?</p>
              <p className="mt-1">Se descontará el stock correspondiente del almacén y el movimiento pasará a estado Procesado (al contado, sin registro de pagos).</p>
            </div>
          </div>
          {egresoConfirmMov && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div><span className="text-slate-400">Documento:</span> <strong>{egresoConfirmMov.nro_documento_sunat || egresoConfirmMov.numero}</strong></div>
              <div><span className="text-slate-400">Proveedor:</span> <strong>{egresoConfirmMov.proveedor_nombre || '-'}</strong></div>
              <div><span className="text-slate-400">Ítems:</span> <strong>{egresoConfirmMov.cant_movs || 0}</strong></div>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(despachoConfirmMov)}
        onClose={() => !isDespachando && setDespachoConfirmMov(null)}
        title="Confirmar Despacho de Transferencia"
        size="md"
        variant="modal"
        confirmText={isDespachando ? 'Despachando...' : 'Sí, despachar transferencia'}
        cancelText="Cancelar"
        isProcessing={isDespachando}
        onConfirm={handleConfirmarDespacho}
      >
        {despachoConfirmMov && (() => {
          const esInter =
            despachoConfirmMov.almacen_origen_branch_id &&
            despachoConfirmMov.almacen_destino_branch_id &&
            despachoConfirmMov.almacen_origen_branch_id !== despachoConfirmMov.almacen_destino_branch_id
          return (
            <div className="space-y-4">
              <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/50">
                <PaperAirplaneIcon className="h-6 w-6 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div className="text-xs text-sky-900 dark:text-sky-200 leading-relaxed">
                  <p className="font-bold">
                    {esInter ? 'Transferencia Inter-Sucursal (En tránsito)' : 'Transferencia Intra-Sucursal (1 paso)'}
                  </p>
                  <p className="mt-1">
                    {esInter
                      ? 'Se descontará el stock del almacén origen y la transferencia pasará a estado "En transito" hasta ser recepcionada en destino (R125).'
                      : 'Se descontará del almacén origen e ingresará inmediatamente al almacén destino de la misma sucursal.'}
                  </p>
                </div>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div><span className="text-slate-400">Código:</span> <strong>{despachoConfirmMov.numero}</strong></div>
                <div>
                  <span className="text-slate-400">Ruta:</span>{' '}
                  <strong>{despachoConfirmMov.almacen_origen_nombre || 'Origen'} → {despachoConfirmMov.almacen_destino_nombre || 'Destino'}</strong>
                </div>
                <div><span className="text-slate-400">Ítems:</span> <strong>{despachoConfirmMov.cant_movs || 0}</strong></div>
              </div>
            </div>
          )
        })()}
      </Modal>

      <Modal
        isOpen={Boolean(revertirConfirmMov)}
        onClose={() => !isRevirtiendo && setRevertirConfirmMov(null)}
        title="Revertir Transferencia en Tránsito"
        size="md"
        variant="modal"
        confirmText={isRevirtiendo ? 'Revirtiendo...' : 'Confirmar Reversión'}
        cancelText="Cancelar"
        isProcessing={isRevirtiendo}
        onConfirm={handleConfirmarReversion}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50">
            <ArrowUturnLeftIcon className="h-6 w-6 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
              <p className="font-bold">Reversión de mercadería en tránsito</p>
              <p className="mt-1">Se devolverá todo el stock y lotes al almacén origen y la transferencia quedará en estado Anulado.</p>
            </div>
          </div>
          {revertirConfirmMov && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1">
              <div><span className="text-slate-400">Código:</span> <strong>{revertirConfirmMov.numero}</strong></div>
              <div>
                <span className="text-slate-400">Ruta:</span>{' '}
                <strong>{revertirConfirmMov.almacen_origen_nombre || 'Origen'} → {revertirConfirmMov.almacen_destino_nombre || 'Destino'}</strong>
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Motivo de la reversión *
            </label>
            <textarea
              rows={2}
              placeholder="Explique por qué se cancela o retorna la transferencia en tránsito..."
              value={motivoReversion}
              onChange={(e) => setMotivoReversion(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none transition-all text-sm font-medium dark:text-white placeholder:text-slate-400"
            />
          </div>
        </div>
      </Modal>

      <CreditFormModal
        isOpen={creditModal.open}
        onClose={() => setCreditModal({ open: false, mov: null, total: 0 })}
        movimiento={creditModal.mov}
        totalCalculado={creditModal.total}
        onProcessed={(movProc) => {
          setCreditModal({ open: false, mov: null, total: 0 })
          setIngresoPanel({ open: false, id: null, sire: null })
          setSalidaPanel({ open: false, id: null })
          loadAll()
          handleOpenAuditoria(movProc)
        }}
      />
    </div>
  )
}
