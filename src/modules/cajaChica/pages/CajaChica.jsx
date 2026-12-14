import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { PrinterIcon } from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { ActionCell, ExportExcelButton, RefreshButton, ViewRowButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/DateRangeFilter.jsx'
import DetalleSesionModal from '../components/DetalleSesionModal.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

export default function CajaChica() {
  const { hasPermission } = usePermission()
  const canAdmin = hasPermission('caja_chica.administrar')
  const canAperturar = hasPermission('caja_chica.aperturar')

  const [tab, setTab] = useState('sesiones')
  const [cajasOperativas, setCajasOperativas] = useState([])
  const [sesiones, setSesiones] = useState([])
  const [movimientos, setMovimientos] = useState([])
  const [vales, setVales] = useState([])
  const [auditoria, setAuditoria] = useState([])
  const [loading, setLoading] = useState(false)

  const [fechaInicio, setFechaInicio] = useState(getInicioMesStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)
  const [selectedSesionId, setSelectedSesionId] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCajas, resSesiones, resMovs, resVales, resAud] = await Promise.all([
      cajaChicaController.listarCajas({ solo_operativas: true }),
      cajaChicaController.listarSesiones({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined }),
      cajaChicaController.listarMovimientos({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined }),
      cajaChicaController.listarVales({}),
      cajaChicaController.listarAuditoria({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined })
    ])
    if (resCajas.success) setCajasOperativas(resCajas.data || [])
    if (resSesiones.success) setSesiones(resSesiones.data || [])
    if (resMovs.success) setMovimientos(resMovs.data || [])
    if (resVales.success) setVales(resVales.data || [])
    if (resAud.success) setAuditoria(resAud.data || [])
    setLoading(false)
  }, [fechaInicio, fechaFin])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const kpis = useMemo(() => {
    const fondoTotal = cajasOperativas.reduce((a, c) => a + Number(c.monto_fondo_fijo || 0), 0)
    const saldoActual = cajasOperativas.reduce((a, c) => a + Number(c.monto_actual || 0), 0)
    const totalGastado = sesiones.reduce((a, s) => a + Number(s.monto_gastado || 0), 0)
    const sesionesAbiertas = sesiones.filter((s) => s.estado === 'ABIERTA').length
    return { fondoTotal, saldoActual, totalGastado, sesionesAbiertas }
  }, [cajasOperativas, sesiones])

  const cajaSeleccionadaDetalle = useMemo(() => {
    if (!selectedSesionId) return null
    const ses = sesiones.find((s) => s.id === selectedSesionId)
    return ses ? cajasOperativas.find((c) => c.id === ses.caja_chica_id) || null : null
  }, [selectedSesionId, sesiones, cajasOperativas])

  const handleAperturar = async (caja) => {
    const res = await cajaChicaController.aperturarSesion(caja.id, {
      observacion: 'Apertura operativa de sesión'
    })
    if (res.success) {
      toast.success('Sesión aperturada', `Se abrió sesión para ${caja.nombre}.`)
      loadData()
      if (res.data?.id) setSelectedSesionId(res.data.id)
    } else {
      toast.error('No se pudo aperturar', res.message)
    }
  }

  const handleExportResumen = async () => {
    const res = await cajaChicaController.reporteResumen({
      fecha_desde: fechaInicio || undefined,
      fecha_hasta: fechaFin || undefined
    })
    if (!res.success || !res.data?.length) {
      toast.info('Sin datos', 'No hay sesiones para exportar.')
      return
    }
    const rows = res.data.map((r) => ({
      'Caja Chica': r.caja_nombre,
      Responsable: r.responsable_nombre || '-',
      Estado: r.estado,
      Apertura: r.fecha_apertura ? new Date(r.fecha_apertura).toLocaleString('es-PE') : '-',
      Cierre: r.fecha_cierre ? new Date(r.fecha_cierre).toLocaleString('es-PE') : '-',
      'Fondo Fijo': Number(r.monto_fondo_fijo || 0).toFixed(2),
      Inicial: Number(r.monto_inicial || 0).toFixed(2),
      Reposiciones: Number(r.total_reposiciones || 0).toFixed(2),
      Gastos: Number(r.total_gastos || 0).toFixed(2),
      'Saldo Teórico': Number(r.saldo_teorico || 0).toFixed(2),
      'Arqueo Declarado': r.arqueo_declarado !== null ? Number(r.arqueo_declarado).toFixed(2) : '-',
      Diferencia: r.diferencia !== null ? Number(r.diferencia).toFixed(2) : '-',
      'Estado Arqueo': r.estado_arqueo
    }))
    exportToExcel(rows, `CajaChica_Resumen_${getTodayStr()}`, 'Sesiones')
  }

  const sesionesColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Operar',
        cell: ({ row }) => (
          <ActionCell>
            <ViewRowButton
              onClick={() => setSelectedSesionId(row.original.id)}
              title="Ver movimientos, vales, gastos y arqueo"
            />
          </ActionCell>
        ),
        enableColumnFilter: false,
        enableSorting: false
      },
      { accessorKey: 'caja_nombre', header: 'Caja Chica' },
      { accessorKey: 'usuario_nombre', header: 'Responsable' },
      {
        accessorKey: 'fecha_apertura',
        header: 'Apertura',
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.fecha_apertura ? new Date(row.original.fecha_apertura).toLocaleString('es-PE') : '-'}
          </span>
        )
      },
      {
        accessorKey: 'monto_inicial',
        header: 'Inicial',
        cell: ({ row }) => <div className="text-right font-mono text-xs">S/ {Number(row.original.monto_inicial || 0).toFixed(2)}</div>
      },
      {
        accessorKey: 'monto_reembolsado',
        header: 'Reposiciones',
        cell: ({ row }) => <div className="text-right font-mono text-xs text-emerald-600">S/ {Number(row.original.monto_reembolsado || 0).toFixed(2)}</div>
      },
      {
        accessorKey: 'monto_gastado',
        header: 'Gastos',
        cell: ({ row }) => <div className="text-right font-mono text-xs text-rose-600">S/ {Number(row.original.monto_gastado || 0).toFixed(2)}</div>
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ row }) => (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${row.original.estado === 'ABIERTA' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
            {row.original.estado}
          </span>
        )
      }
    ],
    []
  )

  const movsColumns = useMemo(
    () => [
      {
        accessorKey: 'fecha_comprobante',
        header: 'Fecha',
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.fecha_comprobante || (row.original.created_at ? new Date(row.original.created_at).toLocaleDateString('es-PE') : '-')}
          </span>
        )
      },
      { accessorKey: 'caja_nombre', header: 'Caja' },
      { accessorKey: 'tipo_movimiento', header: 'Tipo' },
      {
        accessorKey: 'categoria_nombre',
        header: 'Categoría',
        cell: ({ row }) => <span>{row.original.categoria_nombre || '-'}</span>
      },
      { accessorKey: 'concepto', header: 'Concepto' },
      {
        accessorKey: 'total',
        header: 'Monto',
        cell: ({ row }) => (
          <div className={`text-right font-mono text-xs font-bold ${row.original.tipo_movimiento === 'EGRESO' ? 'text-rose-600' : 'text-emerald-600'}`}>
            S/ {Number(row.original.total || 0).toFixed(2)}
          </div>
        )
      },
      { accessorKey: 'estado_revision', header: 'Revisión' },
      { accessorKey: 'estado', header: 'Estado' }
    ],
    []
  )

  const valesColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Sesión',
        cell: ({ row }) => (
          <ActionCell>
            <ViewRowButton onClick={() => setSelectedSesionId(row.original.caja_chica_sesion_id)} title="Ir a sesión" />
          </ActionCell>
        ),
        enableColumnFilter: false,
        enableSorting: false
      },
      { accessorKey: 'correlativo', header: 'Vale' },
      { accessorKey: 'caja_nombre', header: 'Caja Chica' },
      { accessorKey: 'beneficiario_nombre', header: 'Beneficiario' },
      { accessorKey: 'concepto', header: 'Concepto' },
      { accessorKey: 'fecha_limite', header: 'Límite' },
      {
        accessorKey: 'monto_entregado',
        header: 'Entregado',
        cell: ({ row }) => <div className="text-right font-mono text-xs font-bold">S/ {Number(row.original.monto_entregado || 0).toFixed(2)}</div>
      },
      { accessorKey: 'estado', header: 'Estado' }
    ],
    []
  )

  const audColumns = useMemo(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Fecha',
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.created_at ? new Date(row.original.created_at).toLocaleString('es-PE') : '-'}
          </span>
        )
      },
      { accessorKey: 'accion', header: 'Acción' },
      { accessorKey: 'usuario_nombre', header: 'Usuario' },
      {
        accessorKey: 'monto_afectado',
        header: 'Monto',
        cell: ({ row }) => <div className="text-right font-mono text-xs">S/ {Number(row.original.monto_afectado || 0).toFixed(2)}</div>
      },
      { accessorKey: 'motivo', header: 'Motivo' }
    ],
    []
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Caja Chica (Operación Diaria)"
        subtitle="Apertura de sesión, registro de gastos, vales a rendir, reposiciones y arqueo físico (R204)"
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
            {canAdmin && (
              <Link
                to="/cajas-chicas"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Administrar en Manager
              </Link>
            )}
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar caja chica" />
            <ExportExcelButton onClick={handleExportResumen} disabled={isLoading} label="Excel" />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              title="Imprimir vista"
            >
              <PrinterIcon className="h-4 w-4" />
              PDF
            </button>
          </>
        }
      />

      {!selectedSesionId && (
        <>
          <KpiSummary
            items={[
              { label: 'Fondo Fijo Asignado', value: kpis.fondoTotal, currency: true, tone: 'default' },
              { label: 'Saldo Disponible', value: kpis.saldoActual, currency: true, tone: 'teal' },
              { label: 'Gastos del Periodo', value: kpis.totalGastado, currency: true, tone: 'danger' },
              { label: 'Sesiones Abiertas', value: kpis.sesionesAbiertas, tone: 'muted' }
            ]}
          />

          {cajasOperativas.length === 0 ? (
            <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-200">
              No tienes cajas chicas activas asignadas en esta sucursal.{' '}
              {canAdmin ? (
                <Link to="/cajas-chicas" className="underline font-bold">
                  Configura una en Gestión → Cajas Chicas
                </Link>
              ) : (
                'Solicita el alta a Administración (Manager).'
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {cajasOperativas.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono font-bold text-[#01a59c]">{c.identificador_caja}</div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{c.nombre}</div>
                    <div className="text-xs text-slate-500 truncate">
                      Resp: {c.responsable_nombre || '-'} · Saldo: <strong className="font-mono">S/ {Number(c.monto_actual || 0).toFixed(2)}</strong>
                    </div>
                  </div>
                  {c.sesion_abierta ? (
                    <button
                      type="button"
                      onClick={() => setSelectedSesionId(c.sesion_abierta.id)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer shrink-0"
                    >
                      Operar Sesión
                    </button>
                  ) : (
                    canAperturar && (
                      <button
                        type="button"
                        onClick={() => handleAperturar(c)}
                        className="px-3 py-2 rounded-xl bg-[#01a59c] text-white text-xs font-bold hover:bg-[#018e86] cursor-pointer shrink-0"
                      >
                        Aperturar
                      </button>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {!selectedSesionId && (
        <div className="flex flex-wrap gap-2 text-sm">
          {[
            { id: 'sesiones', label: `Sesiones (${sesiones.length})` },
            { id: 'movimientos', label: `Movimientos (${movimientos.length})` },
            { id: 'vales', label: `Vales (${vales.length})` },
            { id: 'auditoria', label: `Auditoría (${auditoria.length})` }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#01a59c] text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {selectedSesionId ? (
        <DetalleSesionModal
          isOpen={Boolean(selectedSesionId)}
          onClose={() => setSelectedSesionId(null)}
          sesionId={selectedSesionId}
          caja={cajaSeleccionadaDetalle}
          onRefreshList={loadData}
        />
      ) : tab === 'sesiones' ? (
        <DataTable data={sesiones} columns={sesionesColumns} pagination={true} loading={isLoading} />
      ) : tab === 'movimientos' ? (
        <DataTable data={movimientos} columns={movsColumns} pagination={true} loading={isLoading} />
      ) : tab === 'vales' ? (
        <DataTable data={vales} columns={valesColumns} pagination={true} loading={isLoading} />
      ) : (
        <DataTable data={auditoria} columns={audColumns} pagination={true} loading={isLoading} />
      )}
    </div>
  )
}
