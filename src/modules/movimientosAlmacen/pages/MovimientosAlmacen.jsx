import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  CheckCircleIcon,
  ClipboardDocumentCheckIcon,
  DocumentArrowDownIcon,
  ExclamationTriangleIcon,
  MagnifyingGlassIcon,
  MinusCircleIcon,
  PencilSquareIcon,
  PrinterIcon,
  TrashIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import Can from '../../../components/ui/Can.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import RowActionMenu from '../../../components/ui/RowActionMenu.jsx'
import { ExportExcelButton, NewButton, RefreshButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { usePermission } from '../../../hooks/usePermission'
import { useAuthStore } from '../../../store/useAuthStore'
import { toast } from '../../../utils/toast'
import { cajaController } from '../../caja/controllers/caja'
import { movalmacenController } from '../controllers/movalmacen'
import MovimientoIngresoModal from '../components/MovimientoIngresoModal.jsx'
import MovimientoSalidaModal from '../components/MovimientoSalidaModal.jsx'
import CreditFormModal from '../components/CreditFormModal.jsx'
import {
  exportarExcelMovimientos,
  imprimirPdfMovimiento,
  imprimirTicketMovimiento
} from '../utils/movimientoPrint'

export default function MovimientosAlmacen() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const { hasPermission, hasConfig } = usePermission()

  const today = getTodayStr()
  const [dateRange, setDateRange] = useState({ from: today, to: today })
  const [almacenId, setAlmacenId] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('todos')
  const [busq, setBusq] = useState('')
  const [items, setItems] = useState([])
  const [resumen, setResumen] = useState({ total_con_comprobante: 0, total_sin_comprobante: 0 })
  const [catalogos, setCatalogos] = useState({ almacenes: [], tiposTransaccion: [], notasEgreso: [], ordenesCompra: [] })
  const [loading, setLoading] = useState(false)
  const [cajaBloqueada, setCajaBloqueada] = useState(false)

  // Solo 3 flujos esenciales: ingreso, salida, cobrar (+ auditoría inline)
  const [ingresoPanel, setIngresoPanel] = useState({ open: false, id: null, sire: null })
  const [salidaPanel, setSalidaPanel] = useState({ open: false, id: null })
  const [creditModal, setCreditModal] = useState({ open: false, mov: null, total: 0 })
  const [auditoriaState, setAuditoriaState] = useState({ mov: null, rows: [], loading: false })
  const [movAAnular, setMovAAnular] = useState(null)
  const [isAnulando, setIsAnulando] = useState(false)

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
      setResumen(listRes.resumen)
    } else {
      toast.error('Error', listRes.message)
    }
    if (catRes.success) setCatalogos(catRes.data)
  }, [dateRange.from, dateRange.to, almacenId])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  useEffect(() => {
    if (location.state?.compraDelaSunat) {
      validarCajaYAbrir(1, location.state.compraDelaSunat)
    }
  }, [location.state, validarCajaYAbrir])

  const filtered = useMemo(() => {
    return items.filter((m) => {
      if (estadoFiltro !== 'todos' && m.estado !== estadoFiltro) return false
      const q = busq.toLowerCase().trim()
      if (!q) return true
      return (
        m.numero?.toLowerCase().includes(q) ||
        m.nro_documento_sunat?.toLowerCase().includes(q) ||
        m.proveedor_nombre?.toLowerCase().includes(q) ||
        m.observacion?.toLowerCase().includes(q)
      )
    })
  }, [items, estadoFiltro, busq])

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

  const columns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        cell: ({ row }) => {
          const m = row.original
          const procesado = m.estado === 'Procesado'
          const anulado = m.estado === 'Anulado'
          const actions = [
            {
              label: procesado ? 'Ver Detalle' : 'Editar',
              icon: PencilSquareIcon,
              tone: 'blue',
              visible: !anulado && (procesado || hasPermission('movalmacen.editar')),
              onClick: () =>
                m.tipo_movimiento === 1
                  ? setIngresoPanel({ open: true, id: m.id, sire: null })
                  : setSalidaPanel({ open: true, id: m.id })
            },
            { label: 'Descargar PDF A4', icon: DocumentArrowDownIcon, tone: 'teal', visible: true, onClick: () => handlePrint(m, 'pdf') },
            { label: 'Ticket 80mm', icon: PrinterIcon, tone: 'amber', visible: true, onClick: () => handlePrint(m, 'ticket') },
            { label: 'Auditar', icon: ClipboardDocumentCheckIcon, tone: 'emerald', visible: procesado, onClick: () => handleOpenAuditoria(m) },
            {
              label: 'Procesar',
              icon: CheckCircleIcon,
              tone: 'emerald',
              visible: !procesado && !anulado && m.cant_movs > 0 && hasPermission('movalmacen.procesar'),
              onClick: () => setCreditModal({ open: true, mov: m, total: m.total })
            },
            {
              label: 'Anular',
              icon: TrashIcon,
              tone: 'rose',
              visible: !procesado && !anulado && hasPermission('movalmacen.eliminar'),
              onClick: () => setMovAAnular(m)
            }
          ]
          return <RowActionMenu items={actions} />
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
              : est === 'Anulado'
              ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
          return <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}`}>{est}</span>
        }
      },
      {
        accessorKey: 'tipo_movimiento',
        header: 'Tipo',
        cell: ({ row }) => (
          <span className={`font-bold ${row.original.tipo_movimiento === 1 ? 'text-[#01a59c]' : 'text-amber-600 dark:text-amber-400'}`}>
            {row.original.tipo_movimiento === 1 ? 'Ingreso' : 'Salida'}
          </span>
        )
      },
      { accessorKey: 'numero', header: 'Código' },
      { accessorKey: 'fecha_movimiento', header: 'Fecha Mov.', cell: ({ row }) => String(row.original.fecha_movimiento || '').slice(0, 10) },
      { accessorKey: 'nro_documento_sunat', header: 'Nro. Doc.', cell: ({ row }) => row.original.nro_documento_sunat || '-' },
      { accessorKey: 'tipo_comprobante_desc', header: 'Tipo Doc.' },
      { accessorKey: 'proveedor_nombre', header: 'Proveedor' },
      { accessorKey: 'total_inafectos', header: 'Inafectas', cell: ({ row }) => Number(row.original.total_inafectos || 0).toFixed(2) },
      { accessorKey: 'total_exoneradas', header: 'Exoneradas', cell: ({ row }) => Number(row.original.total_exoneradas || 0).toFixed(2) },
      { accessorKey: 'total', header: 'Total', cell: ({ row }) => <span className="font-bold">{Number(row.original.total || 0).toFixed(2)}</span> },
      { accessorKey: 'tipo_pago_desc', header: 'Tipo Pago', cell: ({ row }) => row.original.tipo_pago_desc || '-' },
      { accessorKey: 'observacion', header: 'Descripción' }
    ],
    [hasPermission]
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
            <RefreshButton onClick={loadAll} loading={loading} title="Actualizar movimientos de almacén" />
            <Can I="ver" a="movalmacen">
              <ExportExcelButton
                onClick={() => exportarExcelMovimientos(filtered)}
                disabled={loading || filtered.length === 0}
                label="Excel"
                title="Exportar movimientos de almacén a Excel"
              />
            </Can>
            <Can I="crear" a="movalmacen">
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

      <div className="flex flex-col lg:flex-row items-center justify-between gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 w-full lg:w-auto overflow-x-auto">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'Sin procesar', label: 'Sin procesar' },
            { id: 'Procesado', label: 'Procesados' },
            { id: 'Anulado', label: 'Anulados' }
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setEstadoFiltro(f.id)}
              className={`flex-1 lg:flex-none px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                estadoFiltro === f.id
                  ? f.id === 'Anulado'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/60">
            <span className="font-bold text-slate-500 dark:text-slate-400">Con comprobante:</span>
            <span className="font-black text-[#01a59c]">S/ {resumen.total_con_comprobante.toFixed(2)}</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <span className="font-bold text-slate-500 dark:text-slate-400">Sin comprobante:</span>
            <span className="font-black text-slate-700 dark:text-slate-200">S/ {resumen.total_sin_comprobante.toFixed(2)}</span>
          </div>
        </div>

        <div className="relative w-full lg:w-72">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar código, Nro. doc, proveedor..."
            value={busq}
            onChange={(e) => setBusq(e.target.value)}
            className="w-full pl-9 pr-4 py-1.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#01a59c] focus:bg-white dark:focus:bg-slate-900 outline-none text-xs dark:text-white transition-all"
          />
        </div>
      </div>

      {/* ── CONTENEDOR IN-PLACE CUBRIENDO LA LISTA ── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden transition-all duration-300">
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
        ) : auditoriaState.mov ? (
          <Modal
            isOpen={Boolean(auditoriaState.mov)}
            onClose={() => setAuditoriaState({ mov: null, rows: [], loading: false })}
            title="Auditoría de Stock del Movimiento"
            subtitle={`Movimiento: ${auditoriaState.mov?.nro_documento_sunat || auditoriaState.mov?.numero || '-'}`}
            variant="inline"
            hideConfirm
            cancelText="Volver"
          >
            <div className="table-container max-h-[60vh] overflow-auto">
              <table className="w-full text-sm">
                <thead className="table-thead">
                  <tr>
                    <th className="px-3 py-2 text-left">Producto</th>
                    <th className="px-3 py-2 text-right">Cantidad Anterior</th>
                    <th className="px-3 py-2 text-right">Cantidad Modificada</th>
                    <th className="px-3 py-2 text-right">Cantidad Actual</th>
                    <th className="px-3 py-2 text-right">Cantidad Grabada</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                  {auditoriaState.loading ? (
                    <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-500">Cargando auditoría...</td></tr>
                  ) : auditoriaState.rows.length === 0 ? (
                    <tr><td colSpan={5} className="px-3 py-6 text-center text-slate-500">Sin registros de auditoría.</td></tr>
                  ) : (
                    auditoriaState.rows.map((r) => {
                      const mod = Number(r.cantidad_modificada || 0)
                      return (
                        <tr key={r.id}>
                          <td className="px-3 py-2 font-medium">{r.producto_nombre || '-'} {r.presentacion_nombre ? `(${r.presentacion_nombre})` : ''}</td>
                          <td className="px-3 py-2 text-right">{Number(r.cantidad_anterior || 0)}</td>
                          <td className={`px-3 py-2 text-right font-bold ${mod >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{mod >= 0 ? `+${mod}` : mod}</td>
                          <td className="px-3 py-2 text-right">{Number(r.cantidad_actual || 0)}</td>
                          <td className="px-3 py-2 text-right font-semibold">{Number(r.cantidad_grabada || 0)}</td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Modal>
        ) : (
          <DataTable
            data={filtered}
            columns={columns}
            pagination={true}
            loading={loading}
            emptyMessage="No se encontraron movimientos de almacén para el rango seleccionado."
          />
        )}
      </div>

      <Modal
        isOpen={cajaBloqueada}
        onClose={() => setCajaBloqueada(false)}
        title="Aviso de apertura de caja"
        size="md"
        variant="modal"
        confirmText="Ir a caja"
        onConfirm={() => navigate('/caja')}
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
              <div><span className="text-slate-400">Proveedor:</span> <strong>{movAAnular.proveedor_nombre || '-'}</strong></div>
            </div>
          )}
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
