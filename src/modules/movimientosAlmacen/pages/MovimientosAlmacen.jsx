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
  const [egresoConfirmMov, setEgresoConfirmMov] = useState(null)
  const [isProcesandoEgreso, setIsProcesandoEgreso] = useState(false)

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
    } else if (location.state?.compraId) {
      movalmacenController.createDesdeCompra(location.state.compraId).then((res) => {
        if (!res.success) return toast.error('Error', res.message)
        loadAll()
        setIngresoPanel({ open: true, id: res.data.id, sire: null })
      })
    }
  }, [location.state, validarCajaYAbrir, loadAll])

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
        id: 'procesar',
        header: 'Procesar',
        cell: ({ row }) => {
          const m = row.original
          const sinProcesar = m.estado === 'Sin procesar'
          const tieneProductos = Number(m.cant_movs || 0) > 0
          const tienePermiso = hasPermission('movalmacen.procesar')
          const puedeProcesar = sinProcesar && tieneProductos && tienePermiso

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
              : 'Validar y procesar movimiento'

          return (
            <button
              type="button"
              disabled={!puedeProcesar}
              title={titleMsg}
              onClick={() =>
                m.tipo_movimiento === 1
                  ? setCreditModal({ open: true, mov: m, total: m.total })
                  : setEgresoConfirmMov(m)
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${puedeProcesar
                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-emerald-900/50 cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-500 dark:border-slate-700 cursor-not-allowed opacity-70'
                }`}
            >
              <CheckCircleIcon className="h-4 w-4" />
              <span>Procesar</span>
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
                const fechaProc = head.fecha_procesamiento || mov.updated_at || head.created_at
                return (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                    <div>
                      <span className="text-slate-400 block">Tipo / Documento</span>
                      <span className={`font-bold ${esIngreso ? 'text-[#01a59c]' : 'text-amber-600 dark:text-amber-400'}`}>
                        {esIngreso ? 'Ingreso' : 'Salida'}
                      </span>{' '}
                      <span className="font-semibold text-slate-800 dark:text-white">
                        · {head.numero_documento || mov.nro_documento_sunat || mov.numero || '-'}
                      </span>
                      <span className="block text-[11px] text-slate-500">{head.tipo_comprobante_desc || mov.tipo_comprobante_desc || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Almacén / Proveedor</span>
                      <span className="font-bold text-slate-800 dark:text-white block truncate">{head.almacen_nombre || mov.almacen_nombre || '-'}</span>
                      <span className="text-[11px] text-slate-500 block truncate">
                        {head.proveedor_nombre || mov.proveedor_nombre || '-'}
                        {head.proveedor_ruc ? ` (${head.proveedor_ruc})` : ''}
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
