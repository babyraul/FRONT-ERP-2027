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
import DetalleCuentaCobrarModal from '../components/DetalleCuentaCobrarModal.jsx'
import CobroMasivoModal from '../components/CobroMasivoModal.jsx'
import { cuentasPorCobrarController } from '../controllers/cuentasPorCobrarController.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

const getInicioMesStr = () => {
  const hoy = new Date()
  return toDateStr(new Date(hoy.getFullYear(), hoy.getMonth(), 1))
}

export default function CuentasPorCobrar() {
  const { hasPermission } = usePermission()
  const canCobrar = hasPermission('cuecobrar.cobrar')

  const [cuentas, setCuentas] = useState([])
  const [filteredCuentas, setFilteredCuentas] = useState([])
  const [antiguedad, setAntiguedad] = useState([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('cartera')

  const [estado, setEstado] = useState('TODAS')
  const [soloVencidas, setSoloVencidas] = useState(false)
  const [fechaInicio, setFechaInicio] = useState(getInicioMesStr)
  const [fechaFin, setFechaFin] = useState(getTodayStr)

  const [selectedCuentaId, setSelectedCuentaId] = useState(null)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [isCobroMasivoOpen, setIsCobroMasivoOpen] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCxc, resAnt] = await Promise.all([
      cuentasPorCobrarController.listar({
        estado: estado !== 'TODAS' ? estado : undefined,
        solo_vencidas: soloVencidas || undefined,
        desde: fechaInicio || undefined,
        hasta: fechaFin || undefined
      }),
      cuentasPorCobrarController.antiguedad()
    ])
    if (resCxc.success) {
      const list = resCxc.data || []
      setCuentas(list)
      setFilteredCuentas(list)
      setSelectedIds(new Set())
    } else {
      toast.error('Error al cargar cartera', resCxc.message)
    }
    if (resAnt.success) {
      setAntiguedad(resAnt.data || [])
    }
    setLoading(false)
  }, [estado, soloVencidas, fechaInicio, fechaFin])

  useEffect(() => {
    loadData()
  }, [loadData])

  const { isLoading, handleRefresh } = useRefresh(loadData, loading)

  // R179: KPIs estrictamente sobre filteredCuentas (sin fallback engañoso)
  const kpis = useMemo(() => {
    let totalCartera = 0
    let totalCobrado = 0
    let saldoPendiente = 0
    let saldoVencido = 0
    const hoy = getTodayStr()

    filteredCuentas.forEach((c) => {
      if (c.estado === 'ANULADO') return
      totalCartera += Number(c.monto_total_visual || 0)
      totalCobrado += Number(c.monto_cobrado_visual || 0)
      const pend = Number(c.saldo_pendiente_visual || 0)
      saldoPendiente += pend
      if (['PENDIENTE', 'PARCIAL'].includes(c.estado) && c.fecha_vencimiento && String(c.fecha_vencimiento).slice(0, 10) < hoy) {
        saldoVencido += pend
      }
    })

    return { totalCartera, totalCobrado, saldoPendiente, saldoVencido }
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
        if (firstCuenta && firstCuenta.cliente_id !== cuenta.cliente_id) {
          toast.warning('Mismo cliente requerido', 'El cobro masivo solo permite agrupar créditos de un mismo cliente.')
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
      toast.info('Sin datos', 'No hay cuentas por cobrar filtradas para exportar.')
      return
    }
    const rows = filteredCuentas.map((c) => ({
      'Comprobante': c.venta_numero || c.venta_id,
      'Cliente': c.cliente_nombre || '-',
      'N° Documento': c.cliente_documento || '-',
      'Fecha Emisión': String(c.fecha_emision || '').slice(0, 10),
      'Fecha Vencimiento': String(c.fecha_vencimiento || '').slice(0, 10),
      'Días': c.cant_dias_credito,
      'Cuotas': c.cant_cuotas,
      'Total': Number(c.monto_total_visual || 0).toFixed(2),
      'Cobrado': Number(c.monto_cobrado_visual || 0).toFixed(2),
      'Saldo Pendiente': Number(c.saldo_pendiente_visual || 0).toFixed(2),
      'Estado': c.estado
    }))
    exportToExcel(rows, `CuentasPorCobrar_Resumen_${getTodayStr()}`, 'CxC')
  }

  const handleExportDetallado = async () => {
    const res = await cuentasPorCobrarController.reporteDetallado({
      estado: estado !== 'TODAS' ? estado : undefined,
      desde: fechaInicio || undefined,
      hasta: fechaFin || undefined
    })
    if (!res.success || !res.data?.length) {
      toast.info('Sin datos', 'No hay detalle de cuotas para exportar.')
      return
    }
    const rows = res.data.map((r) => ({
      'Comprobante': r.venta_numero || r.venta_id,
      'Cliente': r.cliente_nombre || '-',
      'Documento': r.cliente_documento || '-',
      'Cuota': `${r.numero_cuota}${r.subcuota ? `.${r.subcuota}` : ''}`,
      'Fecha Programada': String(r.fecha_programada || '').slice(0, 10),
      'Fecha Cobro': r.fecha_pago ? new Date(r.fecha_pago).toLocaleString('es-PE') : '-',
      'Destino': r.destino_fondo || '-',
      'Banco': r.banco_nombre || '-',
      'N° Operación': r.numero_operacion || '-',
      'Monto Cuota': Number(r.monto_visual || 0).toFixed(2),
      'Monto Cobrado': Number(r.monto_cobrado_visual || 0).toFixed(2),
      'Estado Cuota': r.detalle_estado,
      'Motivo Anulación': r.motivo_anulacion || '-'
    }))
    exportToExcel(rows, `CuentasPorCobrar_Detallado_${getTodayStr()}`, 'CxC_Detalle')
  }

  const columns = useMemo(
    () => [
      {
        id: 'acciones',
        header: 'Info',
        cell: ({ row }) => {
          const c = row.original
          const seleccionable = canCobrar && ['PENDIENTE', 'PARCIAL'].includes(c.estado)
          return (
            <ActionCell>
              {seleccionable && (
                <input
                  type="checkbox"
                  checked={selectedIds.has(c.id)}
                  onChange={() => handleToggleSelect(c)}
                  title="Seleccionar para cobro masivo (mismo cliente)"
                  className="accent-[#01a59c] cursor-pointer"
                />
              )}
              <ViewRowButton
                onClick={() => setSelectedCuentaId(c.id)}
                title="Ver cronograma, cobrar y auditar"
              />
            </ActionCell>
          )
        },
        enableColumnFilter: false,
        enableSorting: false
      },
      {
        accessorKey: 'venta_numero',
        header: 'Comprobante',
        cell: ({ row }) => (
          <span className=" text-xs font-bold text-slate-800 dark:text-slate-100">
            {row.original.venta_numero || '-'}
          </span>
        )
      },
      {
        accessorKey: 'cliente_nombre',
        header: 'Cliente',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-semibold text-xs text-slate-800 dark:text-slate-100">
              {row.original.cliente_nombre || '-'}
            </span>
            <span className="text-[10px]  text-slate-900">
              {row.original.cliente_documento || ''}
            </span>
          </div>
        )
      },
      {
        accessorKey: 'fecha_emision',
        header: 'Emisión / Venc.',
        cell: ({ row }) => (
          <div className=" text-xs">
            <div>{String(row.original.fecha_emision || '').slice(0, 10)}</div>
            <div className="text-[10px] text-slate-900">
              Vence: {String(row.original.fecha_vencimiento || '').slice(0, 10)}
            </div>
          </div>
        )
      },
      {
        accessorKey: 'cant_cuotas',
        header: 'Plazo',
        cell: ({ row }) => (
          <span className=" text-xs">
            {row.original.cant_dias_credito}d / {row.original.cant_cuotas} cta(s)
          </span>
        )
      },
      {
        accessorKey: 'monto_total_visual',
        header: 'Total',
        cell: ({ row }) => (
          <div className="text-right  text-xs font-bold">
            S/ {Number(row.original.monto_total_visual || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'monto_cobrado_visual',
        header: 'Cobrado',
        cell: ({ row }) => (
          <div className="text-right  text-xs font-bold text-emerald-600">
            S/ {Number(row.original.monto_cobrado_visual || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'saldo_pendiente_visual',
        header: 'Saldo Pend.',
        cell: ({ row }) => (
          <div className="text-right  text-xs font-black text-rose-600">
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
    ],
    [canCobrar, selectedIds, handleToggleSelect]
  )

  return (
    <div className="space-y-6 p-6">
      {/* ── ENCABEZADO CON WIDGET DE FECHAS EN EL CENTRO ── */}
      <PageHeader
        title="Cuentas por Cobrar"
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
            {canCobrar && selectedIds.size > 0 && (
              <button
                type="button"
                onClick={() => setIsCobroMasivoOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#01a59c] text-white text-xs font-bold hover:bg-[#018e86] cursor-pointer shadow-sm"
              >
                <BanknotesIcon className="h-4 w-4" />
                Cobro Masivo ({selectedIds.size})
              </button>
            )}
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Actualizar cartera" />
            <ExportExcelButton onClick={handleExportGenerico} disabled={isLoading || filteredCuentas.length === 0} label="Excel" />
            <ExportExcelButton onClick={handleExportDetallado} disabled={isLoading} label="Excel Detallado" />
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              title="Imprimir o guardar como PDF (R173 / R84)"
            >
              <PrinterIcon className="h-4 w-4" />
              PDF
            </button>
          </>
        }
      />

      {/* ── RESUMEN DE CARTERA ── */}
      <KpiSummary
        items={[
          { label: 'Total Cartera', value: kpis.totalCartera, currency: true, tone: 'default' },
          { label: 'Total Cobrado', value: kpis.totalCobrado, currency: true, tone: 'teal' },
          { label: 'Saldo Pendiente', value: kpis.saldoPendiente, currency: true, tone: 'muted' },
          { label: 'Saldo Vencido', value: kpis.saldoVencido, currency: true, tone: 'danger' }
        ]}
      />

      {/* ── PESTAÑAS Y FILTROS SECUNDARIOS ── */}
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
            Cartera de Créditos ({cuentas.length})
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

      {/* ── CONTENIDO PRINCIPAL SIN WRAPPER BG-WHITE PLANO ── */}
      {selectedCuentaId ? (
        <DetalleCuentaCobrarModal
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
                <th className="p-2.5 text-left">Cliente</th>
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
                    No hay saldos pendientes de clientes.
                  </td>
                </tr>
              ) : (
                antiguedad.map((a, idx) => (
                  <tr key={a.cliente_id || idx}>
                    <td className="p-2.5">
                      <div className="font-bold">{a.cliente_nombre}</div>
                      <div className="text-[10px]  text-slate-400">{a.cliente_documento}</div>
                    </td>
                    <td className="p-2.5 text-right ">S/ {Number(a.por_vencer_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right  text-amber-600">S/ {Number(a.vencido_1_15_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right  text-orange-600">S/ {Number(a.vencido_16_30_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right  text-rose-600 font-bold">S/ {Number(a.vencido_mas_30_visual || 0).toFixed(2)}</td>
                    <td className="p-2.5 text-right  font-black">S/ {Number(a.total_pendiente_visual || 0).toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <CobroMasivoModal
        isOpen={isCobroMasivoOpen}
        onClose={() => setIsCobroMasivoOpen(false)}
        selectedCuentas={selectedCuentas}
        onSuccess={loadData}
      />
    </div>
  )
}
