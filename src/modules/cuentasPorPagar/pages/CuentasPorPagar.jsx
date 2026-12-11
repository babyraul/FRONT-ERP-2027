import { useEffect, useState, useCallback, useMemo } from 'react'
import { PrinterIcon, BanknotesIcon } from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import ListSkeleton from '../../../components/ui/ListSkeleton.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { ActionCell, ExportExcelButton, RefreshButton, ViewRowButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr, toDateStr } from '../../../components/ui/DateRangeFilter.jsx'
import DetalleCuentaPagarModal from '../components/DetalleCuentaPagarModal.jsx'
import PagoMasivoModal from '../components/PagoMasivoModal.jsx'
import { cuentasPorPagarController } from '../controllers/cuentasPorPagarController.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

export default function CuentasPorPagar() {
  const { hasPermission } = usePermission()
  const canPagar = hasPermission('cuepagar.pagar')

  const [cuentas, setCuentas] = useState([])
  const [filteredCuentas, setFilteredCuentas] = useState([])
  const [antiguedad, setAntiguedad] = useState([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('cartera')

  const [estado, setEstado] = useState('TODAS')
  const [origen, setOrigen] = useState('TODOS')
  const [soloVencidas, setSoloVencidas] = useState(false)
  const [fechaInicio, setFechaInicio] = useState(getInicioMesStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)

  const [selectedCuentaId, setSelectedCuentaId] = useState(null)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [isPagoMasivoOpen, setIsPagoMasivoOpen] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCxp, resAnt] = await Promise.all([
      cuentasPorPagarController.listar({
        estado: estado !== 'TODAS' ? estado : undefined,
        origen: origen !== 'TODOS' ? origen : undefined,
        solo_vencidas: soloVencidas || undefined,
        desde: fechaInicio || undefined,
        hasta: fechaFin || undefined
      }),
      cuentasPorPagarController.antiguedad()
    ])
    if (resCxp.success) {
      const list = resCxp.data || []
      setCuentas(list)
      setFilteredCuentas(list)
      setSelectedIds(new Set())
    } else {
      toast.error('Error al cargar obligaciones', resCxp.message)
    }
    if (resAnt.success) {
      setAntiguedad(resAnt.data || [])
    }
    setLoading(false)
  }, [estado, origen, soloVencidas, fechaInicio, fechaFin])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  // R179: KPIs estrictamente sobre filteredCuentas (sin fallback engañoso)
  const kpis = useMemo(() => {
    let totalObligaciones = 0
    let totalPagado = 0
    let saldoPendiente = 0
    let saldoVencido = 0
    const hoy = getTodayStr()

    filteredCuentas.forEach((c) => {
      if (c.estado === 'ANULADO') return
      totalObligaciones += Number(c.monto_total_visual || 0)
      totalPagado += Number(c.monto_pagado_visual || 0)
      const pend = Number(c.saldo_pendiente_visual || 0)
      saldoPendiente += pend
      if (['PENDIENTE', 'PARCIAL'].includes(c.estado) && c.fecha_vencimiento && String(c.fecha_vencimiento).slice(0, 10) < hoy) {
        saldoVencido += pend
      }
    })

    return { totalObligaciones, totalPagado, saldoPendiente, saldoVencido }
  }, [filteredCuentas])

  const handleToggleSelect = useCallback((cuenta) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(cuenta.id)) {
        next.delete(cuenta.id)
        return next
      }
      if (next.size > 0) {
        const firstId = next.values().next().value
        const firstCuenta = cuentas.find((c) => c.id === firstId)
        if (firstCuenta && firstCuenta.id_proveedor !== cuenta.id_proveedor) {
          toast.warning('Mismo proveedor requerido', 'El pago masivo solo permite agrupar obligaciones de un mismo proveedor.')
          return prev
        }
      }
      next.add(cuenta.id)
      return next
    })
  }, [cuentas])

  const selectedCuentas = useMemo(
    () => cuentas.filter((c) => selectedIds.has(c.id)),
    [cuentas, selectedIds]
  )

  const handleExportGenerico = () => {
    if (filteredCuentas.length === 0) {
      toast.info('Sin datos', 'No hay cuentas por pagar filtradas para exportar.')
      return
    }
    const rows = filteredCuentas.map((c) => ({
      'Origen': c.origen || '-',
      'Proveedor': c.proveedor_razon_social || '-',
      'RUC': c.proveedor_ruc || '-',
      'Fecha Emisión': String(c.fecha_emision || '').slice(0, 10),
      'Fecha Vencimiento': String(c.fecha_vencimiento || '').slice(0, 10),
      'Cuotas': c.cant_cuotas,
      'Total': Number(c.monto_total_visual || 0).toFixed(2),
      'Pagado': Number(c.monto_pagado_visual || 0).toFixed(2),
      'Saldo Pendiente': Number(c.saldo_pendiente_visual || 0).toFixed(2),
      'Estado': c.estado
    }))
    exportToExcel(rows, `CuentasPorPagar_Resumen_${getTodayStr()}`, 'CxP')
  }

  const handleExportDetallado = async () => {
    const res = await cuentasPorPagarController.reporteDetallado({
      estado: estado !== 'TODAS' ? estado : undefined,
      desde: fechaInicio || undefined,
      hasta: fechaFin || undefined
    })
    if (!res.success || !res.data?.length) {
      toast.info('Sin datos', 'No hay detalle de cuotas para exportar.')
      return
    }
    const rows = res.data.map((r) => ({
      'Origen': r.origen || '-',
      'Proveedor': r.proveedor_razon_social || '-',
      'RUC': r.proveedor_ruc || '-',
      'Cuota': `${r.numero_cuota}${r.subcuota ? `.${r.subcuota}` : ''}`,
      'Fecha Programada': String(r.fecha_programada || '').slice(0, 10),
      'Fecha Pago': r.fecha_pago ? new Date(r.fecha_pago).toLocaleString('es-PE') : '-',
      'Origen Fondo': r.origen_fondo || '-',
      'Banco': r.banco_nombre || '-',
      'N° Operación': r.numero_operacion || '-',
      'Monto Cuota': Number(r.monto_visual || 0).toFixed(2),
      'Monto Pagado': Number(r.monto_pagado_visual || 0).toFixed(2),
      'Estado Cuota': r.detalle_estado,
      'Motivo Anulación': r.motivo_anulacion || '-'
    }))
    exportToExcel(rows, `CuentasPorPagar_Detallado_${getTodayStr()}`, 'CxP_Detalle')
  }

  const columns = useMemo(
    () => {
      const cols = [
        {
          id: 'acciones',
          header: 'Info',
          cell: ({ row }) => {
            const c = row.original
            const seleccionable = canPagar && ['PENDIENTE', 'PARCIAL'].includes(c.estado)
            return (
              <ActionCell>
                {seleccionable && (
                  <input
                    type="checkbox"
                    checked={selectedIds.has(c.id)}
                    onChange={() => handleToggleSelect(c)}
                    title="Seleccionar para pago masivo (mismo proveedor)"
                    className="accent-[#01a59c] cursor-pointer"
                  />
                )}
                <ViewRowButton
                  onClick={() => setSelectedCuentaId(c.id)}
                  title="Ver cronograma, pagar y auditar"
                />
              </ActionCell>
            )
          },
          enableColumnFilter: false,
          enableSorting: false
        },
      {
        accessorKey: 'origen',
        header: 'Origen',
        cell: ({ row }) => (
          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-200">
            {row.original.origen || '-'}
          </span>
        )
      },
      {
        accessorKey: 'proveedor_razon_social',
        header: 'Proveedor',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-semibold text-xs text-slate-800 dark:text-slate-100">
              {row.original.proveedor_razon_social || '-'}
            </span>
            <span className="text-[10px] text-slate-500">
              {row.original.proveedor_ruc || ''}
            </span>
          </div>
        )
      },
      {
        accessorKey: 'fecha_emision',
        header: 'Emisión / Venc.',
        cell: ({ row }) => (
          <div className="text-xs">
            <div>{String(row.original.fecha_emision || '').slice(0, 10)}</div>
            <div className="text-[10px] text-slate-500">
              Vence: {String(row.original.fecha_vencimiento || '').slice(0, 10)}
            </div>
          </div>
        )
      },
      {
        accessorKey: 'cant_cuotas',
        header: 'Cuotas',
        cell: ({ row }) => (
          <span className="text-xs font-mono">
            {row.original.cant_cuotas} cta(s)
          </span>
        )
      },
      {
        accessorKey: 'monto_total_visual',
        header: 'Total',
        cell: ({ row }) => (
          <div className="text-right text-xs font-bold font-mono">
            S/ {Number(row.original.monto_total_visual || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'monto_pagado_visual',
        header: 'Pagado',
        cell: ({ row }) => (
          <div className="text-right text-xs font-bold font-mono text-emerald-600">
            S/ {Number(row.original.monto_pagado_visual || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'saldo_pendiente_visual',
        header: 'Saldo Pend.',
        cell: ({ row }) => (
          <div className="text-right text-xs font-black font-mono text-rose-600">
            S/ {Number(row.original.saldo_pendiente_visual || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ row }) => {
          const est = row.original.estado
          const badge =
            est === 'PAGADO'
              ? 'bg-emerald-100 text-emerald-700'
              : est === 'PARCIAL'
                ? 'bg-amber-100 text-amber-700'
                : est === 'ANULADO'
                  ? 'bg-slate-200 text-slate-600'
                  : 'bg-rose-100 text-rose-700'
          return (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge}`}>
              {est}
            </span>
          )
        }
      }
      ]
      return cols
    },
    [canPagar, selectedIds, handleToggleSelect]
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Cuentas por Pagar"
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
            {canPagar && selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => setIsPagoMasivoOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#01a59c] text-white text-xs font-bold hover:bg-[#018e86] cursor-pointer shadow-sm"
              >
                <BanknotesIcon className="h-4 w-4" />
                Pago Masivo ({selectedIds.size})
              </button>
            )}
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar obligaciones" />
            <ExportExcelButton onClick={handleExportGenerico} disabled={isLoading || filteredCuentas.length === 0} label="Excel" />
            <ExportExcelButton onClick={handleExportDetallado} disabled={isLoading} label="Excel Detallado" />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              title="Imprimir o guardar como PDF (R84)"
            >
              <PrinterIcon className="h-4 w-4" />
              PDF
            </button>
          </>
        }
      />

      <KpiSummary
        items={[
          { label: 'Total Obligaciones', value: kpis.totalObligaciones, currency: true, tone: 'default' },
          { label: 'Total Pagado', value: kpis.totalPagado, currency: true, tone: 'teal' },
          { label: 'Saldo Pendiente', value: kpis.saldoPendiente, currency: true, tone: 'muted' },
          { label: 'Saldo Vencido', value: kpis.saldoVencido, currency: true, tone: 'danger' }
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('cartera')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${tab === 'cartera'
              ? 'bg-[#01a59c] text-white'
              : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
          >
            Cartera de Obligaciones ({cuentas.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('antiguedad')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${tab === 'antiguedad'
              ? 'bg-[#01a59c] text-white'
              : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
          >
            Antigüedad de Saldos ({antiguedad.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={origen}
            onChange={(e) => setOrigen(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold outline-none focus:ring-1 focus:ring-[#01a59c]"
          >
            <option value="TODOS">Todos los orígenes</option>
            <option value="COMPRA">Compra</option>
            <option value="MOVIMIENTO_ALMACEN">Movimiento Almacén</option>
          </select>

          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold outline-none focus:ring-1 focus:ring-[#01a59c]"
          >
            <option value="TODAS">Todos los estados</option>
            <option value="PENDIENTE">Pendientes</option>
            <option value="PARCIAL">Parciales</option>
            <option value="PAGADO">Pagados</option>
            <option value="ANULADO">Anulados</option>
          </select>

          <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={soloVencidas}
              onChange={(e) => setSoloVencidas(e.target.checked)}
              className="accent-[#01a59c]"
            />
            Solo Vencidas
          </label>
        </div>
      </div>

      {selectedCuentaId ? (
        <DetalleCuentaPagarModal
          isOpen={Boolean(selectedCuentaId)}
          onClose={() => setSelectedCuentaId(null)}
          cuentaId={selectedCuentaId}
          onRefreshList={loadData}
        />
      ) : tab === 'cartera' ? (
        <DataTable
          data={cuentas}
          columns={columns}
          pagination={true}
          loading={isLoading}
          onFilteredData={setFilteredCuentas}
        />
      ) : (
        <div className="table-container">
          <table className="w-full text-xs">
            <thead className="table-thead">
              <tr>
                <th className="p-2.5 text-left">Proveedor</th>
                <th className="p-2.5 text-right">Por Vencer</th>
                <th className="p-2.5 text-right">1–15 días</th>
                <th className="p-2.5 text-right">16–30 días</th>
                <th className="p-2.5 text-right">+30 días</th>
                <th className="p-2.5 text-right">Total Pendiente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-4">
                    <ListSkeleton rows={5} />
                  </td>
                </tr>
              ) : antiguedad.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-400">
                    No hay saldos pendientes de proveedores.
                  </td>
                </tr>
              ) : (
                antiguedad.map((a, idx) => (
                  <tr key={a.id_proveedor || idx}>
                    <td className="p-2.5">
                      <div className="font-bold">{a.proveedor_razon_social}</div>
                      <div className="text-[10px] text-slate-400">{a.proveedor_ruc}</div>
                    </td>
                    <td className="p-2.5 text-right font-mono">S/ {Number(a.por_vencer_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right font-mono text-amber-600">S/ {Number(a.vencido_1_15_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right font-mono text-orange-600">S/ {Number(a.vencido_16_30_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right font-mono text-rose-600 font-bold">S/ {Number(a.vencido_mas_30_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right font-mono font-black">S/ {Number(a.total_pendiente_visual || 0).toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <PagoMasivoModal
        isOpen={isPagoMasivoOpen}
        onClose={() => setIsPagoMasivoOpen(false)}
        selectedCuentas={selectedCuentas}
        onSuccess={loadData}
      />
    </div>
  )
}
