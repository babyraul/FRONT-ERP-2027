import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  ArrowPathIcon,
  ArrowUpTrayIcon,
  CreditCardIcon,
  TruckIcon,
  ClipboardDocumentListIcon,
  EyeIcon,
  PencilSquareIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import RowActionMenu from '../../../components/ui/RowActionMenu.jsx'
import {
  ExportExcelButton,
  ExportPdfButton,
  NewButton,
  RefreshButton,
  ToolbarActionButton,
} from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/dateRangeUtils.js'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import Can from '../../../components/ui/Can.jsx'
import Modal from '../../../components/ui/Modal.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { sireController } from '../controllers/sireController.js'
import CompraFormModal from '../components/CompraFormModal.jsx'
import ProcesarCompraModal from '../components/ProcesarCompraModal.jsx'
import DetalleCompraModal from '../components/DetalleCompraModal.jsx'
import AuditoriaCompraModal from '../components/AuditoriaCompraModal.jsx'
import RecepcionCompraModal from '../components/RecepcionCompraModal.jsx'
import AnularCompraModal from '../components/AnularCompraModal.jsx'
import { ConciliarSireModal } from '../components/SireModals.jsx'
import SirePanel from '../components/SirePanel.jsx'
import SireStatsCards from '../components/SireStatsCards.jsx'
import { useComprasSire } from '../hooks/useComprasSire.js'
import { exportarSireExcel, exportarSirePdf } from '../utils/sireHelpers.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

const BADGE_CLASSES = {
  ACEPTADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  ANULADO: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  PAGADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  PARCIAL: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  PENDIENTE: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  RECIBIDO: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  CONCILIADO: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  CONCILIADO_SIRE: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  DISCREPANCIA: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  REGISTRADO: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}

export default function Compras() {
  const { hasPermission } = usePermission()
  const [tab, setTab] = useState('compras')
  const [filtroRapido, setFiltroRapido] = useState('TODOS')
  const [compras, setCompras] = useState([])
  const [filteredCompras, setFilteredCompras] = useState([])
  const [auditoriaRows, setAuditoriaRows] = useState([])
  const [catalogos, setCatalogos] = useState({
    almacenes: [],
    bancos: [],
    detracciones: [],
    movimientos_sin_compra: [],
  })
  const [loading, setLoading] = useState(false)

  const [fechaDesde, setFechaDesde] = useState(getInicioMesStr)
  const [fechaHasta, setFechaHasta] = useState(getTodayStr)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [compraEdit, setCompraEdit] = useState(null)
  const [sireInicial, setSireInicial] = useState(null)
  const [selectedCompraId, setSelectedCompraId] = useState(null)
  const [selectedAuditoriaCompraId, setSelectedAuditoriaCompraId] = useState(null)
  const [compraProcesar, setCompraProcesar] = useState(null)
  const [compraRecepcion, setCompraRecepcion] = useState(null)
  const [compraAnular, setCompraAnular] = useState(null)
  const [sireConciliar, setSireConciliar] = useState(null)
  const [sireExtrayendo, setSireExtrayendo] = useState(null)

  const sire = useComprasSire()

  const handleConvertirSireACompra = useCallback(async (s) => {
    if (!s?.id) return
    setSireExtrayendo(s)
    let xmlContent = ''
    try {
      if (!s.archivo_xml) {
        await sireController.descargarArchivos({ id: s.id })
      }
      const xmlRes = await sireController.obtenerArchivoTexto({ id: s.id, tipo: 'xml' })
      if (xmlRes.success && xmlRes.text) {
        xmlContent = xmlRes.text
      } else {
        toast.warning(
          'Sin XML disponible',
          'No se pudo obtener el XML desde SUNAT. Se abrirá el formulario con los datos de cabecera SIRE.'
        )
      }
    } finally {
      setSireExtrayendo(null)
      setCompraEdit(null)
      setSireInicial({ ...s, xmlContent })
      setIsFormOpen(true)
    }
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCompras, resCat, resAud] = await Promise.all([
      comprasController.listar({
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
        limit: 100,
      }),
      comprasController.obtenerCatalogos(),
      comprasController.listarAuditoria({ limit: 100 }),
    ])

    if (resCompras.success) {
      const list = resCompras.data || []
      setCompras(list)
      setFilteredCompras(list)
    } else {
      toast.error('Error al cargar compras', resCompras.message)
    }
    if (resCat.success) setCatalogos(resCat.data)
    if (resAud.success) setAuditoriaRows(resAud.data || [])

    setLoading(false)
  }, [fechaDesde, fechaHasta])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const handleOpenRecepcion = useCallback(async (compraRow) => {
    const res = await comprasController.obtenerPorId(compraRow.id)
    if (res.success && res.data) {
      setCompraRecepcion(res.data)
    } else {
      toast.error('Error al cargar detalle', res.message || 'No se pudo cargar los ítems para recepcionar.')
    }
  }, [])

  const comprasVisibles = useMemo(() => {
    if (filtroRapido === 'PENDIENTE_PAGO') {
      return compras.filter((c) => c.estado !== 'ANULADO' && ['PENDIENTE', 'PARCIAL'].includes(c.estado_pago))
    }
    if (filtroRapido === 'PENDIENTE_RECEPCION') {
      return compras.filter((c) => c.estado !== 'ANULADO' && ['PENDIENTE', 'PARCIAL'].includes(c.estado_recepcion))
    }
    if (filtroRapido === 'SIRE') {
      return compras.filter((c) => c.estado !== 'ANULADO' && c.estado_sunat === 'CONCILIADO_SIRE')
    }
    return compras
  }, [compras, filtroRapido])

  const kpis = useMemo(() => {
    let totalMonto = 0
    let pendientesPago = 0
    let pendientesRecepcion = 0
    let conciliadasSire = 0

    filteredCompras.forEach((c) => {
      if (c.estado === 'ANULADO') return
      totalMonto += Number(c.total || 0)
      if (['PENDIENTE', 'PARCIAL'].includes(c.estado_pago)) pendientesPago += 1
      if (['PENDIENTE', 'PARCIAL'].includes(c.estado_recepcion)) pendientesRecepcion += 1
      if (c.estado_sunat === 'CONCILIADO_SIRE') conciliadasSire += 1
    })

    return { totalMonto, pendientesPago, pendientesRecepcion, conciliadasSire }
  }, [filteredCompras])

  const handleExportExcel = () => {
    if (tab === 'sire') {
      if (sire.filteredDocs.length === 0) {
        toast.info('Sin datos', 'No hay registros SIRE para exportar.')
        return
      }
      exportarSireExcel(sire.filteredDocs, sire.periodoMMAAAA)
      return
    }

    if (tab === 'auditoria') {
      if (auditoriaRows.length === 0) {
        toast.info('Sin datos', 'No hay registros de auditoría para exportar.')
        return
      }
      const rows = auditoriaRows.map((a) => ({
        Fecha: formatearFechaHora(a.created_at),
        Acción: a.accion,
        Usuario: a.usuario_nombre || '-',
        'Estado Ant.': a.estado_anterior || '-',
        'Estado Nuevo': a.estado_nuevo || '-',
        Motivo: a.motivo || '-',
      }))
      exportToExcel(rows, `Compras_Auditoria_${getTodayStr()}`, 'Auditoria')
      return
    }

    if (filteredCompras.length === 0) {
      toast.info('Sin datos', 'No hay compras filtradas para exportar.')
      return
    }
    const rows = filteredCompras.map((c) => ({
      Registro: formatearFechaHora(c.fecha_registro || c.created_at),
      Emisión: formatearFechaHora(c.fecha_emision),
      Tipo: c.tipo_comprobante_id,
      Comprobante: `${c.serie}-${c.correlativo}`,
      Origen: c.tipo_origen,
      Formal: c.es_formal ? 'SI' : 'NO',
      RUC: c.proveedor_ruc || '-',
      Proveedor: c.proveedor_razon_social || '-',
      Moneda: c.id_moneda || 'PEN',
      Subtotal: Number(c.subtotal || 0).toFixed(2),
      IGV: Number(c.igv || 0).toFixed(2),
      Flete: Number(c.monto_flete || 0).toFixed(2),
      Detracción: Number(c.monto_detraccion || 0).toFixed(2),
      Total: Number(c.total || 0).toFixed(2),
      'Estado Pago': c.estado_pago,
      'Estado Recepción': c.estado_recepcion,
      'Estado SIRE': c.estado_sunat,
      Estado: c.estado,
    }))
    exportToExcel(rows, `Compras_${getTodayStr()}`, 'Compras')
  }

  const comprasColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        cell: ({ row }) => {
          const c = row.original
          const puedeEditarOAnular = c.estado !== 'ANULADO' && c.estado_recepcion === 'PENDIENTE' && c.estado_pago !== 'PAGADO'
          const actions = [
            {
              label: 'Ver Detalle',
              icon: EyeIcon,
              tone: 'teal',
              visible: true,
              onClick: () => setSelectedCompraId(c.id),
            },
            {
              label: 'Recepcionar',
              icon: TruckIcon,
              tone: 'emerald',
              visible: c.estado === 'ACEPTADO' && c.estado_recepcion !== 'RECIBIDO' && hasPermission('listcompras.recepcionar'),
              onClick: () => handleOpenRecepcion(c),
            },
            {
              label: 'Auditar',
              icon: ClipboardDocumentListIcon,
              tone: 'blue',
              visible: true,
              onClick: () => setSelectedAuditoriaCompraId(c.id),
            },
            {
              label: 'Editar',
              icon: PencilSquareIcon,
              tone: 'blue',
              visible: puedeEditarOAnular && hasPermission('listcompras.editar'),
              onClick: () => {
                setSireInicial(null)
                setCompraEdit(c)
                setIsFormOpen(true)
              },
            },
            {
              label: 'Anular',
              icon: TrashIcon,
              tone: 'rose',
              visible: puedeEditarOAnular && hasPermission('listcompras.anular'),
              onClick: () => setCompraAnular(c),
            },
          ]
          return <RowActionMenu items={actions} />
        },
        enableColumnFilter: false,
        enableSorting: false,
      },
      {
        id: 'procesar',
        header: 'Procesar',
        cell: ({ row }) => {
          const c = row.original
          if (c.estado !== 'PENDIENTE') {
            return <span className="text-xs text-slate-400">—</span>
          }
          const puedeProcesar = hasPermission('listcompras.pagar')
          return (
            <button
              type="button"
              disabled={!puedeProcesar}
              onClick={() => setCompraProcesar(c)}
              title={
                puedeProcesar
                  ? 'Procesar compra (registrar pago y generar CxP)'
                  : 'No tiene permiso para procesar pagos de compras'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${puedeProcesar
                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-emerald-900/50 cursor-pointer'
                : 'bg-slate-100 text-slate-400 border border-slate-200 dark:bg-slate-800/60 dark:text-slate-500 dark:border-slate-700 cursor-not-allowed opacity-70'
                }`}
            >
              <CreditCardIcon className="h-3.5 w-3.5" />
              Procesar
            </button>
          )
        },
        enableColumnFilter: false,
        enableSorting: false,
      },
      {
        id: 'comprobante',
        header: 'Comprobante',
        accessorFn: (r) => `${r.tipo_comprobante_id} ${r.serie}-${r.correlativo}`,
        cell: ({ row }) => {
          const c = row.original
          return (
            <div className="flex flex-col">
              <span className=" font-bold text-xs text-slate-900 dark:text-white">
                {c.serie}-{c.correlativo}
              </span>
              <span className="text-[10px] text-slate-500">
                {c.es_formal ? 'Formal' : 'Informal'} · {c.tipo_origen}
              </span>
            </div>
          )
        },
      },
      {
        id: 'fecha_registro',
        header: 'Registro',
        accessorFn: (r) => r.fecha_registro || r.created_at,
        cell: ({ row }) => (
          <span className="text-xs">{formatearFechaHora(row.original.fecha_registro || row.original.created_at)}</span>
        ),
      },
      {
        accessorKey: 'fecha_emision',
        header: 'Emisión',
        cell: ({ row }) => (
          <span className=" text-xs">{formatearFechaHora(row.original.fecha_emision)}</span>
        ),
      },
      {
        accessorKey: 'proveedor_razon_social',
        header: 'Proveedor',
        cell: ({ row }) => (
          <div className="flex flex-col max-w-[220px]">
            <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate">
              {row.original.proveedor_razon_social || '-'}
            </span>
            <span className="text-[10px] text-slate-500 ">{row.original.proveedor_ruc || ''}</span>
          </div>
        ),
      },
      {
        accessorKey: 'total',
        header: 'Total',
        cell: ({ row }) => {
          const c = row.original
          return (
            <div className="text-right">
              <div className=" font-bold text-xs text-slate-900 dark:text-white">
                {c.id_moneda || 'PEN'} {Number(c.total || 0).toFixed(2)}
              </div>
              {c.aplica_detraccion && (
                <div className="text-[10px]  text-amber-600">
                  Detr: -{Number(c.monto_detraccion || 0).toFixed(2)}
                </div>
              )}
            </div>
          )
        },
      },
      {
        accessorKey: 'estado_pago',
        header: 'Pago',
        meta: {
          filterVariant: 'select',
          filterOptions: [
            { value: 'PENDIENTE', label: 'PENDIENTE' },
            { value: 'PARCIAL', label: 'PARCIAL' },
            { value: 'PAGADO', label: 'PAGADO' },
            { value: 'ANULADO', label: 'ANULADO' },
          ],
        },
        cell: ({ row }) => {
          const c = row.original
          return (
            <div className="flex flex-col items-start gap-0.5">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLASSES[c.estado_pago] || BADGE_CLASSES.PENDIENTE}`}>
                {c.estado_pago}
              </span>
            </div>
          )
        },
      },
      {
        accessorKey: 'estado_recepcion',
        header: 'Recepción',
        meta: {
          filterVariant: 'select',
          filterOptions: [
            { value: 'PENDIENTE', label: 'PENDIENTE' },
            { value: 'PARCIAL', label: 'PARCIAL' },
            { value: 'RECIBIDO', label: 'RECIBIDO' },
          ],
        },
        cell: ({ row }) => (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLASSES[row.original.estado_recepcion] || BADGE_CLASSES.PENDIENTE}`}>
            {row.original.estado_recepcion}
          </span>
        ),
      },
      {
        accessorKey: 'estado_sunat',
        header: 'SIRE',
        meta: {
          filterVariant: 'select',
          filterOptions: [
            { value: 'REGISTRADO', label: 'REGISTRADO' },
            { value: 'CONCILIADO_SIRE', label: 'CONCILIADO_SIRE' },
          ],
        },
        cell: ({ row }) => (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLASSES[row.original.estado_sunat] || BADGE_CLASSES.REGISTRADO}`}>
            {row.original.estado_sunat}
          </span>
        ),
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        meta: {
          filterVariant: 'select',
          filterOptions: [
            { value: 'PENDIENTE', label: 'PENDIENTE' },
            { value: 'ACEPTADO', label: 'ACEPTADO' },
            { value: 'ANULADO', label: 'ANULADO' },
          ],
        },
        cell: ({ row }) => (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLASSES[row.original.estado] || BADGE_CLASSES.ACEPTADO}`}>
            {row.original.estado}
          </span>
        ),
      },
    ],
    [handleOpenRecepcion, hasPermission]
  )

  const auditoriaColumns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Fecha / Hora',
        cell: ({ row }) => (
          <span className=" text-xs">{formatearFechaHora(row.original.created_at)}</span>
        ),
      },
      {
        accessorKey: 'accion',
        header: 'Acción',
        meta: {
          filterVariant: 'select',
          filterOptions: [
            { value: 'CREACION', label: 'CREACION' },
            { value: 'IMPORTACION_XML', label: 'IMPORTACION_XML' },
            { value: 'CONVERSION_SIRE', label: 'CONVERSION_SIRE' },
            { value: 'CONCILIACION_SIRE', label: 'CONCILIACION_SIRE' },
            { value: 'PROCESAMIENTO', label: 'PROCESAMIENTO' },
            { value: 'EDICION', label: 'EDICION' },
            { value: 'RECEPCION_ALMACEN', label: 'RECEPCION_ALMACEN' },
            { value: 'NOTA_CREDITO', label: 'NOTA_CREDITO' },
            { value: 'ANULACION', label: 'ANULACION' },
          ],
        },
        cell: ({ row }) => (
          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
            {row.original.accion}
          </span>
        ),
      },
      { accessorKey: 'usuario_nombre', header: 'Usuario' },
      { accessorKey: 'estado_anterior', header: 'Estado Ant.' },
      { accessorKey: 'estado_nuevo', header: 'Estado Nuevo' },
      { accessorKey: 'motivo', header: 'Motivo / Sustento' },
    ],
    []
  )

  const getRowClassName = useCallback((rowData) => {
    if (String(rowData.estado || '').toUpperCase() === 'ANULADO') {
      return 'bg-[#ffcccc]/70 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200 hover:bg-[#ffb3b3]/80 dark:hover:bg-rose-950/60'
    }
    return ''
  }, [])

  const activeLoading = tab === 'sire' ? sire.isLoading : isLoading

  const exportDisabled =
    activeLoading ||
    (tab === 'compras'
      ? filteredCompras.length === 0
      : tab === 'sire'
        ? sire.filteredDocs.length === 0
        : auditoriaRows.length === 0)

  const hasInlineOpen = isFormOpen || Boolean(selectedCompraId) || Boolean(selectedAuditoriaCompraId)
  const syncBadgeLabel = sire.sireUltimoSync ? formatearFechaHora(sire.sireUltimoSync) : 'Nunca'

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Compras"
        subtitle={
          tab === 'sire' ? (
            <span className="inline-flex items-center gap-2 flex-wrap">
              <span>Registro de Compras Electrónicas SUNAT (SIRE RCE)</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Último sync: {syncBadgeLabel}
              </span>
            </span>
          ) : undefined
        }
        dateRange={
          tab !== 'sire'
            ? {
              from: fechaDesde,
              to: fechaHasta,
              onChange: ({ from, to }) => {
                setFechaDesde(from)
                setFechaHasta(to)
              },
            }
            : undefined
        }
        actions={
          <>
            <RefreshButton
              loading={activeLoading}
              onClick={tab === 'sire' ? sire.handleRefresh : handleRefresh}
              title={tab === 'sire' ? 'Actualizar SIRE' : 'Actualizar compras'}
            />
            <ExportExcelButton disabled={exportDisabled} onClick={handleExportExcel} label="Excel" />
            {tab === 'sire' && (
              <Can I="sire_sync" a="listcompras">
                <ToolbarActionButton
                  variant="primary"
                  icon={ArrowPathIcon}
                  onClick={sire.iniciarSyncSunat}
                  label="Sincronizar SUNAT"
                  title="Sincronizar Propuesta RCE desde SUNAT"
                />
                <ToolbarActionButton
                  icon={ArrowUpTrayIcon}
                  onClick={() => sire.setIsImportModalOpen(true)}
                  label="Importar .txt"
                  title="Importar Propuesta RCE SIRE (.txt)"
                />
              </Can>
            )}
            {tab !== 'sire' && (
              <Can I="crear" a="listcompras">
                <NewButton
                  label="Nueva Compra"
                  onClick={() => {
                    setCompraEdit(null)
                    setSireInicial(null)
                    setIsFormOpen(true)
                  }}
                />
              </Can>
            )}
          </>
        }
      />

      {!hasInlineOpen && (
        <>
          {tab === 'sire' ? (
            <SireStatsCards kpis={sire.kpis} periodoMMAAAA={sire.periodoMMAAAA} />
          ) : (
            <KpiSummary
              items={[
                {
                  label: 'Total Compras',
                  value: kpis.totalMonto,
                  currency: true,
                  tone: 'default',
                  active: filtroRapido === 'TODOS',
                  onClick: () => setFiltroRapido('TODOS'),
                },
                {
                  label: 'Pendientes de Pago',
                  value: kpis.pendientesPago,
                  tone: 'danger',
                  active: filtroRapido === 'PENDIENTE_PAGO',
                  onClick: () => setFiltroRapido((prev) => (prev === 'PENDIENTE_PAGO' ? 'TODOS' : 'PENDIENTE_PAGO')),
                },
                {
                  label: 'Pendientes de Recepción',
                  value: kpis.pendientesRecepcion,
                  tone: 'muted',
                  active: filtroRapido === 'PENDIENTE_RECEPCION',
                  onClick: () => setFiltroRapido((prev) => (prev === 'PENDIENTE_RECEPCION' ? 'TODOS' : 'PENDIENTE_RECEPCION')),
                },
                {
                  label: 'Conciliadas SIRE',
                  value: kpis.conciliadasSire,
                  tone: 'teal',
                  active: filtroRapido === 'SIRE',
                  onClick: () => setFiltroRapido((prev) => (prev === 'SIRE' ? 'TODOS' : 'SIRE')),
                },
              ]}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'compras', label: `Compras (${comprasVisibles.length})` },
                { key: 'sire', label: `Conciliación SIRE (${sire.documentos.length})` },
                { key: 'auditoria', label: `Auditoría (${auditoriaRows.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${tab === t.key
                    ? 'bg-[#01a59c] text-white'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {isFormOpen ? (
        <CompraFormModal
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false)
            setCompraEdit(null)
            setSireInicial(null)
          }}
          compraEdit={compraEdit}
          sireInicial={sireInicial}
          catalogos={catalogos}
          onSuccess={() => {
            loadData()
            sire.fetchDocumentos()
          }}
        />
      ) : selectedCompraId ? (
        <DetalleCompraModal
          isOpen={Boolean(selectedCompraId)}
          onClose={() => setSelectedCompraId(null)}
          compraId={selectedCompraId}
          catalogos={catalogos}
          onEditar={(c) => {
            setSireInicial(null)
            setCompraEdit(c)
            setIsFormOpen(true)
          }}
          onChanged={loadData}
        />
      ) : selectedAuditoriaCompraId ? (
        <AuditoriaCompraModal
          isOpen={Boolean(selectedAuditoriaCompraId)}
          onClose={() => setSelectedAuditoriaCompraId(null)}
          compraId={selectedAuditoriaCompraId}
        />
      ) : tab === 'compras' ? (
        <DataTable
          data={comprasVisibles}
          columns={comprasColumns}
          pagination={true}
          loading={isLoading}
          onFilteredData={setFilteredCompras}
          getRowClassName={getRowClassName}
          emptyMessage="No se encontraron compras en el rango seleccionado."
        />
      ) : tab === 'sire' ? (
        <SirePanel
          sire={sire}
          onConvertirACompra={handleConvertirSireACompra}
          onConciliar={(s) => setSireConciliar(s)}
        />
      ) : (
        <DataTable
          data={auditoriaRows}
          columns={auditoriaColumns}
          pagination={true}
          loading={isLoading}
          emptyMessage="Sin eventos de auditoría registrados."
        />
      )}

      <ProcesarCompraModal
        isOpen={Boolean(compraProcesar)}
        onClose={() => setCompraProcesar(null)}
        compra={compraProcesar}
        catalogos={catalogos}
        onSuccess={loadData}
      />

      <RecepcionCompraModal
        isOpen={Boolean(compraRecepcion)}
        onClose={() => setCompraRecepcion(null)}
        compra={compraRecepcion}
        almacenes={catalogos.almacenes}
        onSuccess={loadData}
      />

      <AnularCompraModal
        isOpen={Boolean(compraAnular)}
        onClose={() => setCompraAnular(null)}
        compra={compraAnular}
        onSuccess={loadData}
      />

      <ConciliarSireModal
        isOpen={Boolean(sireConciliar)}
        onClose={() => setSireConciliar(null)}
        sireRow={sireConciliar}
        compras={compras}
        onSuccess={() => {
          loadData()
          sire.fetchDocumentos()
        }}
      />

      <Modal
        isOpen={Boolean(sireExtrayendo)}
        onClose={() => {}}
        variant="modal"
        size="sm"
        title="Extrayendo datos del comprobante"
        subtitle={
          sireExtrayendo
            ? `${sireExtrayendo.serie || ''}-${sireExtrayendo.correlativo || ''} · ${sireExtrayendo.proveedor_nombre || ''}`
            : ''
        }
        showFooter={false}
      >
        <div className="flex items-center gap-3 py-3 text-xs text-slate-600 dark:text-slate-300">
          <ArrowPathIcon className="w-5 h-5 text-[#01a59c] animate-spin shrink-0" />
          <span>Consultando XML en SUNAT y extrayendo productos para precargar el formulario...</span>
        </div>
      </Modal>
    </div>
  )
}
