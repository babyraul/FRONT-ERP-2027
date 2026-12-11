import { useEffect, useState, useCallback, useMemo } from 'react'
import { PlusIcon, PrinterIcon } from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { ActionCell, ExportExcelButton, RefreshButton, ViewRowButton, EditRowButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/DateRangeFilter.jsx'
import CrearCajaChicaModal from '../components/CrearCajaChicaModal.jsx'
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
  const canAdmin = hasPermission('caja_chica.administrar') || hasPermission('caja-chica.crear')
  const canAperturar = hasPermission('caja_chica.aperturar') || hasPermission('caja-chica.crear')

  const [tab, setTab] = useState('sesiones')
  const [cajas, setCajas] = useState([])
  const [sesiones, setSesiones] = useState([])
  const [movimientos, setMovimientos] = useState([])
  const [auditoria, setAuditoria] = useState([])
  const [loading, setLoading] = useState(false)

  const [fechaInicio, setFechaInicio] = useState(getInicioMesStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)

  const [isCajaModalOpen, setIsCajaModalOpen] = useState(false)
  const [cajaEdit, setCajaEdit] = useState(null)
  const [selectedSesionId, setSelectedSesionId] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCajas, resSesiones, resMovs, resAud] = await Promise.all([
      cajaChicaController.listarCajas({ solo_activas: false }),
      cajaChicaController.listarSesiones({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined }),
      cajaChicaController.listarMovimientos({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined }),
      cajaChicaController.listarAuditoria({ fecha_desde: fechaInicio || undefined, fecha_hasta: fechaFin || undefined })
    ])
    if (resCajas.success) setCajas(resCajas.data || [])
    if (resSesiones.success) setSesiones(resSesiones.data || [])
    if (resMovs.success) setMovimientos(resMovs.data || [])
    if (resAud.success) setAuditoria(resAud.data || [])
    setLoading(false)
  }, [fechaInicio, fechaFin])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  const kpis = useMemo(() => {
    const fondoTotal = cajas.filter((c) => c.activo !== false).reduce((a, c) => a + Number(c.monto_fondo_fijo || 0), 0)
    const saldoActual = cajas.filter((c) => c.activo !== false).reduce((a, c) => a + Number(c.monto_actual || 0), 0)
    const totalGastado = sesiones.reduce((a, s) => a + Number(s.monto_gastado || 0), 0)
    const sesionesAbiertas = sesiones.filter((s) => s.estado === 'ABIERTA').length
    return { fondoTotal, saldoActual, totalGastado, sesionesAbiertas }
  }, [cajas, sesiones])

  const handleAperturar = async (caja) => {
    const res = await cajaChicaController.aperturarSesion(caja.id, {
      observacion: 'Apertura de sesión desde web'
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
      'Responsable': r.responsable_nombre || '-',
      'Estado': r.estado,
      'Apertura': r.fecha_apertura ? new Date(r.fecha_apertura).toLocaleString('es-PE') : '-',
      'Cierre': r.fecha_cierre ? new Date(r.fecha_cierre).toLocaleString('es-PE') : '-',
      'Fondo Fijo': Number(r.monto_fondo_fijo || 0).toFixed(2),
      'Inicial': Number(r.monto_inicial || 0).toFixed(2),
      'Reposiciones': Number(r.total_reposiciones || 0).toFixed(2),
      'Gastos': Number(r.total_gastos || 0).toFixed(2),
      'Saldo Teórico': Number(r.saldo_teorico || 0).toFixed(2),
      'Arqueo Declarado': r.arqueo_declarado !== null ? Number(r.arqueo_declarado).toFixed(2) : '-',
      'Diferencia': r.diferencia !== null ? Number(r.diferencia).toFixed(2) : '-',
      'Estado Arqueo': r.estado_arqueo
    }))
    exportToExcel(rows, `CajaChica_Resumen_${getTodayStr()}`, 'Sesiones')
  }

  const sesionesColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Info',
        cell: ({ row }) => (
          <ActionCell>
            <ViewRowButton
              onClick={() => setSelectedSesionId(row.original.id)}
              title="Ver movimientos, registrar gastos y cerrar"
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

  const cajasColumns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Acciones',
        cell: ({ row }) => {
          const c = row.original
          return (
            <ActionCell>
              {canAdmin && (
                <EditRowButton
                  onClick={() => {
                    setCajaEdit(c)
                    setIsCajaModalOpen(true)
                  }}
                  title="Ajustar fondo fijo"
                />
              )}
              {canAperturar && c.activo !== false && (
                <button
                  type="button"
                  onClick={() => handleAperturar(c)}
                  className="px-2 py-1 rounded bg-[#01a59c] text-white text-[11px] font-bold hover:bg-[#018e86] cursor-pointer"
                >
                  Aperturar
                </button>
              )}
            </ActionCell>
          )
        },
        enableColumnFilter: false,
        enableSorting: false
      },
      { accessorKey: 'nombre', header: 'Nombre' },
      { accessorKey: 'usuario_nombre', header: 'Responsable' },
      {
        accessorKey: 'monto_fondo_fijo',
        header: 'Fondo Fijo',
        cell: ({ row }) => <div className="text-right font-mono text-xs font-bold">S/ {Number(row.original.monto_fondo_fijo || 0).toFixed(2)}</div>
      },
      {
        accessorKey: 'monto_actual',
        header: 'Saldo Actual',
        cell: ({ row }) => <div className="text-right font-mono text-xs font-black text-[#01a59c]">S/ {Number(row.original.monto_actual || 0).toFixed(2)}</div>
      },
      {
        accessorKey: 'activo',
        header: 'Estado',
        cell: ({ row }) => (
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${row.original.activo !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
            {row.original.activo !== false ? 'ACTIVA' : 'INACTIVA'}
          </span>
        )
      }
    ],
    [canAdmin, canAperturar]
  )

  const movsColumns = useMemo(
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
      { accessorKey: 'tipo_movimiento', header: 'Tipo' },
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
        title="Caja Chica"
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
              <button
                type="button"
                onClick={() => {
                  setCajaEdit(null)
                  setIsCajaModalOpen(true)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#01a59c] text-white text-xs font-bold hover:bg-[#018e86] cursor-pointer"
              >
                <PlusIcon className="h-4 w-4" />
                Nueva Caja Chica
              </button>
            )}
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar caja chica" />
            <ExportExcelButton onClick={handleExportResumen} disabled={isLoading} label="Excel" />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              title="Imprimir o guardar PDF"
            >
              <PrinterIcon className="h-4 w-4" />
              PDF
            </button>
          </>
        }
      />

      <KpiSummary
        items={[
          { label: 'Fondo Fijo Total', value: kpis.fondoTotal, currency: true, tone: 'default' },
          { label: 'Saldo Disponible', value: kpis.saldoActual, currency: true, tone: 'teal' },
          { label: 'Gastos del Periodo', value: kpis.totalGastado, currency: true, tone: 'danger' },
          { label: 'Sesiones Abiertas', value: kpis.sesionesAbiertas, tone: 'muted' }
        ]}
      />

      <div className="flex flex-wrap gap-2 text-sm">
        {[
          { id: 'sesiones', label: `Sesiones (${sesiones.length})` },
          { id: 'cajas', label: `Fondos Fijos (${cajas.length})` },
          { id: 'movimientos', label: `Movimientos (${movimientos.length})` },
          { id: 'auditoria', label: `Auditoría (${auditoria.length})` }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${tab === t.id
              ? 'bg-[#01a59c] text-white'
              : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {selectedSesionId ? (
        <DetalleSesionModal
          isOpen={Boolean(selectedSesionId)}
          onClose={() => setSelectedSesionId(null)}
          sesionId={selectedSesionId}
          onRefreshList={loadData}
        />
      ) : tab === 'sesiones' ? (
        <DataTable data={sesiones} columns={sesionesColumns} pagination={true} loading={isLoading} />
      ) : tab === 'cajas' ? (
        <DataTable data={cajas} columns={cajasColumns} pagination={true} loading={isLoading} />
      ) : tab === 'movimientos' ? (
        <DataTable data={movimientos} columns={movsColumns} pagination={true} loading={isLoading} />
      ) : (
        <DataTable data={auditoria} columns={audColumns} pagination={true} loading={isLoading} />
      )}

      <CrearCajaChicaModal
        isOpen={isCajaModalOpen}
        onClose={() => setIsCajaModalOpen(false)}
        cajaEdit={cajaEdit}
        onSuccess={loadData}
      />
    </div>
  )
}
