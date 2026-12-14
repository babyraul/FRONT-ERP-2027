import { useEffect, useState, useCallback, useMemo } from 'react'
import { PrinterIcon } from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import {
  ActionCell,
  ExportExcelButton,
  NewButton,
  RefreshButton,
  ViewRowButton,
  DeleteRowButton,
} from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/DateRangeFilter.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { guiasController } from '../controllers/guiasController.js'
import EmitirGuiaModal from '../components/EmitirGuiaModal.jsx'
import DetalleGuiaModal from '../components/DetalleGuiaModal.jsx'
import AnularGuiaModal from '../components/AnularGuiaModal.jsx'
import { imprimirGuiaPdf } from '../utils/guiaPdfPrint.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

const BADGE_CLASSES = {
  EMITIDO: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  ANULADO: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  ACEPTADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  PENDIENTE: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  RECHAZADO: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  ERROR: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  REGISTRADO: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
}

export default function GuiasRemision() {
  const { hasPermission } = usePermission()
  const canCrear = hasPermission('guias.crear')
  const canEliminar = hasPermission('guias.eliminar')

  const [tab, setTab] = useState('guias')
  const [filtroRapido, setFiltroRapido] = useState('TODOS')
  const [guias, setGuias] = useState([])
  const [filteredGuias, setFilteredGuias] = useState([])
  const [auditoriaRows, setAuditoriaRows] = useState([])
  const [catalogos, setCatalogos] = useState({
    sucursal: null,
    almacenes: [],
    motivos_traslado: [],
    series: [],
    vehiculos: [],
    conductores: [],
    transportistas: [],
    ventas_recientes: [],
    clientes: [],
    productos: [],
    lotes: [],
  })
  const [loading, setLoading] = useState(false)

  const [fechaDesde, setFechaDesde] = useState(getInicioMesStr)
  const [fechaHasta, setFechaHasta] = useState(getTodayStr)

  const [isEmitirOpen, setIsEmitirOpen] = useState(false)
  const [selectedGuiaId, setSelectedGuiaId] = useState(null)
  const [guiaAnular, setGuiaAnular] = useState(null)

  const loadCatalogos = useCallback(async () => {
    const resCat = await guiasController.obtenerCatalogos()
    if (resCat.success) setCatalogos(resCat.data)
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resGuias, resCat, resAud] = await Promise.all([
      guiasController.listar({
        fecha_desde: fechaDesde || undefined,
        fecha_hasta: fechaHasta || undefined,
        limit: 150,
      }),
      guiasController.obtenerCatalogos(),
      guiasController.listarAuditoria({ limit: 100 }),
    ])

    if (resGuias.success) {
      const list = resGuias.data || []
      setGuias(list)
      setFilteredGuias(list)
    } else {
      toast.error('Error al cargar guías', resGuias.message)
    }
    if (resCat.success) setCatalogos(resCat.data)
    if (resAud.success) setAuditoriaRows(resAud.data || [])

    setLoading(false)
  }, [fechaDesde, fechaHasta])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const guiasVisibles = useMemo(() => {
    if (filtroRapido === 'EMITIDO') return guias.filter((g) => g.estado === 'EMITIDO')
    if (filtroRapido === 'ACEPTADO') return guias.filter((g) => g.estado_sunat === 'ACEPTADO')
    if (filtroRapido === 'ANULADO') return guias.filter((g) => g.estado === 'ANULADO')
    return guias
  }, [guias, filtroRapido])

  // R179 / R188: KPIs estrictos sobre filas filtradas
  const kpis = useMemo(() => {
    let total = filteredGuias.length
    let emitidas = 0
    let aceptadasSunat = 0
    let anuladas = 0
    filteredGuias.forEach((g) => {
      if (g.estado === 'ANULADO') anuladas += 1
      else emitidas += 1
      if (g.estado_sunat === 'ACEPTADO') aceptadasSunat += 1
    })
    return { total, emitidas, aceptadasSunat, anuladas }
  }, [filteredGuias])

  const handlePrintFromRow = async (guiaId) => {
    const res = await guiasController.obtenerPorId(guiaId)
    if (!res.success || !res.data) {
      toast.error('Error al imprimir', res.message)
      return
    }
    const ok = imprimirGuiaPdf(res.data)
    if (!ok) toast.warning('Ventana bloqueada', 'Permite ventanas emergentes para imprimir el PDF.')
  }

  const handleExportExcel = () => {
    if (tab === 'auditoria') {
      if (auditoriaRows.length === 0) {
        toast.info('Sin datos', 'No hay registros de auditoría para exportar.')
        return
      }
      const rows = auditoriaRows.map((a) => ({
        Fecha: new Date(a.created_at).toLocaleString('es-PE'),
        Guía: a.serie ? `${a.serie}-${String(a.correlativo || '').padStart(6, '0')}` : '-',
        Acción: a.accion,
        Usuario: a.usuario_nombre || '-',
        Estado: `${a.estado_anterior || '-'} -> ${a.estado_nuevo || '-'}`,
        SUNAT: `${a.estado_sunat_anterior || '-'} -> ${a.estado_sunat_nuevo || '-'}`,
        Motivo: a.motivo || '-',
      }))
      exportToExcel(rows, `Guias_Auditoria_${getTodayStr()}`, 'Auditoria')
      return
    }

    if (filteredGuias.length === 0) {
      toast.info('Sin datos', 'No hay guías filtradas para exportar.')
      return
    }
    const rows = filteredGuias.map((g) => ({
      Emisión: String(g.fecha_emision || '').slice(0, 10),
      Traslado: String(g.fecha_traslado || '').slice(0, 10),
      Tipo: g.tipo_comprobante_id === '31' ? '31 - Transportista' : '09 - Remitente',
      Comprobante: `${g.serie}-${String(g.correlativo || '').padStart(6, '0')}`,
      Destinatario: g.cliente_nombre || '-',
      Documento: g.cliente_documento || '-',
      Motivo: g.motivo_traslado_desc || g.motivo_traslado_id || '-',
      Modalidad: g.modalidad_transporte === '01' ? 'Público' : 'Privado',
      'Partida Ubigeo': g.ubigeo_partida,
      'Llegada Ubigeo': g.ubigeo_llegada,
      'Peso (kg)': g.peso || '0',
      Bultos: g.num_bultos || 1,
      Estado: g.estado,
      SUNAT: g.estado_sunat,
    }))
    exportToExcel(rows, `Guias_Remision_${getTodayStr()}`, 'Guias')
  }

  const guiasColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        enableColumnFilter: false,
        enableSorting: false,
        cell: ({ row }) => {
          const g = row.original
          return (
            <ActionCell>
              <ViewRowButton onClick={() => setSelectedGuiaId(g.id)} title="Ver detalle y auditoría" />
              <button
                type="button"
                onClick={() => handlePrintFromRow(g.id)}
                title="Imprimir PDF"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <PrinterIcon className="h-4 w-4" />
              </button>
              {canEliminar && g.estado !== 'ANULADO' && (
                <DeleteRowButton onClick={() => setGuiaAnular(g)} title="Anular guía" />
              )}
            </ActionCell>
          )
        },
      },
      {
        id: 'comprobante',
        header: 'Guía',
        accessorFn: (r) => `${r.tipo_comprobante_id} ${r.serie}-${String(r.correlativo || '').padStart(6, '0')}`,
        cell: ({ row }) => {
          const g = row.original
          return (
            <div className="flex flex-col">
              <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                {g.tipo_comprobante_id} · {g.serie}-{String(g.correlativo || '').padStart(6, '0')}
              </span>
              <span className="text-[10px] text-slate-500">
                {g.tipo_comprobante_id === '31' ? 'Transportista' : 'Remitente'}
                {g.venta_serie ? ` · Venta ${g.venta_serie}-${g.venta_correlativo}` : ''}
              </span>
            </div>
          )
        },
      },
      {
        id: 'fechas',
        header: 'Emisión / Traslado',
        accessorFn: (r) => `${String(r.fecha_emision || '').slice(0, 10)} ${String(r.fecha_traslado || '').slice(0, 10)}`,
        cell: ({ row }) => (
          <div className="flex flex-col font-mono text-xs">
            <span>Em: {String(row.original.fecha_emision || '').slice(0, 10)}</span>
            <span className="text-[10px] text-slate-500">Tr: {String(row.original.fecha_traslado || '').slice(0, 10)}</span>
          </div>
        ),
      },
      {
        accessorKey: 'cliente_nombre',
        header: 'Destinatario',
        cell: ({ row }) => (
          <div className="flex flex-col max-w-[210px]">
            <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate">
              {row.original.cliente_nombre || '-'}
            </span>
            <span className="text-[10px] font-mono text-slate-500">{row.original.cliente_documento || ''}</span>
          </div>
        ),
      },
      {
        id: 'transporte',
        header: 'Motivo / Transporte',
        accessorFn: (r) => `${r.motivo_traslado_desc || ''} ${r.vehiculo_placa || ''} ${r.transportista_razon_social || ''}`,
        cell: ({ row }) => {
          const g = row.original
          return (
            <div className="flex flex-col max-w-[200px]">
              <span className="text-xs font-semibold truncate">{g.motivo_traslado_desc || g.motivo_traslado_id}</span>
              <span className="text-[10px] text-slate-500 truncate">
                {g.modalidad_transporte === '01'
                  ? `Público · ${g.transportista_razon_social || '-'}`
                  : `Privado · ${g.vehiculo_placa || '-'} (${g.conductor_nombre || '-'})`}
              </span>
            </div>
          )
        },
      },
      {
        id: 'ruta',
        header: 'Partida → Llegada',
        accessorFn: (r) => `${r.ubigeo_partida} ${r.ubigeo_llegada} ${r.direccion_llegada}`,
        cell: ({ row }) => (
          <div className="flex flex-col text-[11px] max-w-[200px]">
            <span className="font-mono text-slate-600 dark:text-slate-300">
              {row.original.ubigeo_partida} → {row.original.ubigeo_llegada}
            </span>
            <span className="text-[10px] text-slate-500 truncate">{row.original.direccion_llegada}</span>
          </div>
        ),
      },
      {
        id: 'carga',
        header: 'Peso / Bultos',
        accessorFn: (r) => `${r.peso} ${r.num_bultos}`,
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs">
            <div className="font-bold">{row.original.peso || '0'} kg</div>
            <div className="text-[10px] text-slate-500">{row.original.num_bultos || 1} bulto(s)</div>
          </div>
        ),
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        meta: {
          filterVariant: 'select',
          filterOptions: [
            { value: 'EMITIDO', label: 'EMITIDO' },
            { value: 'ANULADO', label: 'ANULADO' },
          ],
        },
        cell: ({ row }) => (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLASSES[row.original.estado] || BADGE_CLASSES.EMITIDO}`}>
            {row.original.estado}
          </span>
        ),
      },
      {
        accessorKey: 'estado_sunat',
        header: 'SUNAT',
        meta: {
          filterVariant: 'select',
          filterOptions: [
            { value: 'REGISTRADO', label: 'REGISTRADO' },
            { value: 'PENDIENTE', label: 'PENDIENTE' },
            { value: 'ACEPTADO', label: 'ACEPTADO' },
            { value: 'RECHAZADO', label: 'RECHAZADO' },
            { value: 'ERROR', label: 'ERROR' },
          ],
        },
        cell: ({ row }) => (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLASSES[row.original.estado_sunat] || BADGE_CLASSES.REGISTRADO}`}>
            {row.original.estado_sunat}
          </span>
        ),
      },
    ],
    [canEliminar]
  )

  const auditoriaColumns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Fecha / Hora',
        cell: ({ row }) => <span className="font-mono text-xs">{new Date(row.original.created_at).toLocaleString('es-PE')}</span>,
      },
      {
        id: 'guia',
        header: 'Guía',
        accessorFn: (r) => (r.serie ? `${r.serie}-${String(r.correlativo || '').padStart(6, '0')}` : '-'),
        cell: ({ row }) => (
          <span className="font-mono text-xs font-bold">
            {row.original.serie ? `${row.original.serie}-${String(row.original.correlativo || '').padStart(6, '0')}` : '-'}
          </span>
        ),
      },
      {
        accessorKey: 'accion',
        header: 'Acción',
        cell: ({ row }) => (
          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
            {row.original.accion}
          </span>
        ),
      },
      { accessorKey: 'usuario_nombre', header: 'Usuario' },
      {
        id: 'transicion',
        header: 'Estado / SUNAT',
        accessorFn: (r) => `${r.estado_nuevo || ''} ${r.estado_sunat_nuevo || ''}`,
        cell: ({ row }) => (
          <div className="text-[11px]">
            <div>Est: {row.original.estado_anterior || '-'} → {row.original.estado_nuevo || '-'}</div>
            <div className="text-slate-500">SUNAT: {row.original.estado_sunat_anterior || '-'} → {row.original.estado_sunat_nuevo || '-'}</div>
          </div>
        ),
      },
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

  const hasInlineOpen = isEmitirOpen || Boolean(selectedGuiaId)
  const exportDisabled = isLoading || (tab === 'guias' ? filteredGuias.length === 0 : auditoriaRows.length === 0)

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Guías de Remisión Electrónica"
        dateRange={{
          from: fechaDesde,
          to: fechaHasta,
          onChange: ({ from, to }) => {
            setFechaDesde(from)
            setFechaHasta(to)
          },
        }}
        actions={
          <>
            <RefreshButton loading={isLoading} onClick={handleRefresh} title="Actualizar guías" />
            <ExportExcelButton disabled={exportDisabled} onClick={handleExportExcel} label="Excel" />
            {canCrear && (
              <NewButton label="Nueva Guía" onClick={() => setIsEmitirOpen(true)} />
            )}
          </>
        }
      />

      {!hasInlineOpen && (
        <>
          <KpiSummary
            items={[
              {
                label: 'Total Guías (Filtradas)',
                value: kpis.total,
                tone: 'default',
                active: filtroRapido === 'TODOS',
                onClick: () => setFiltroRapido('TODOS'),
              },
              {
                label: 'Emitidas Vigentes',
                value: kpis.emitidas,
                tone: 'teal',
                active: filtroRapido === 'EMITIDO',
                onClick: () => setFiltroRapido((p) => (p === 'EMITIDO' ? 'TODOS' : 'EMITIDO')),
              },
              {
                label: 'Aceptadas SUNAT',
                value: kpis.aceptadasSunat,
                tone: 'teal',
                active: filtroRapido === 'ACEPTADO',
                onClick: () => setFiltroRapido((p) => (p === 'ACEPTADO' ? 'TODOS' : 'ACEPTADO')),
              },
              {
                label: 'Anuladas',
                value: kpis.anuladas,
                tone: 'danger',
                active: filtroRapido === 'ANULADO',
                onClick: () => setFiltroRapido((p) => (p === 'ANULADO' ? 'TODOS' : 'ANULADO')),
              },
            ]}
          />

          <div className="flex flex-wrap gap-2 text-sm">
            {[
              { key: 'guias', label: `Guías (${guiasVisibles.length})` },
              { key: 'auditoria', label: `Auditoría (${auditoriaRows.length})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                  tab === t.key
                    ? 'bg-[#01a59c] text-white'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </>
      )}

      {isEmitirOpen ? (
        <EmitirGuiaModal
          isOpen={isEmitirOpen}
          onClose={() => setIsEmitirOpen(false)}
          catalogos={catalogos}
          onCatalogosReload={loadCatalogos}
          onSuccess={loadData}
        />
      ) : selectedGuiaId ? (
        <DetalleGuiaModal
          isOpen={Boolean(selectedGuiaId)}
          onClose={() => setSelectedGuiaId(null)}
          guiaId={selectedGuiaId}
          onChanged={loadData}
        />
      ) : tab === 'guias' ? (
        <DataTable
          data={guiasVisibles}
          columns={guiasColumns}
          pagination={true}
          loading={isLoading}
          onFilteredData={setFilteredGuias}
          getRowClassName={getRowClassName}
          emptyMessage="No se encontraron guías de remisión en el rango seleccionado."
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

      <AnularGuiaModal
        isOpen={Boolean(guiaAnular)}
        onClose={() => setGuiaAnular(null)}
        guia={guiaAnular}
        onSuccess={loadData}
      />
    </div>
  )
}
