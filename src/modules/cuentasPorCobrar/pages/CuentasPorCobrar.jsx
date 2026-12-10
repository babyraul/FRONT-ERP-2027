import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  BanknotesIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon
} from '@heroicons/react/24/outline'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import { ActionCell, ExportExcelButton, RefreshButton, ViewRowButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import DetalleCuentaCobrarModal from '../components/DetalleCuentaCobrarModal.jsx'
import { cuentasPorCobrarController } from '../controllers/cuentasPorCobrarController.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

export default function CuentasPorCobrar() {
  const [cuentas, setCuentas] = useState([])
  const [antiguedad, setAntiguedad] = useState([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('cartera')

  const [estado, setEstado] = useState('TODAS')
  const [soloVencidas, setSoloVencidas] = useState(false)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  const [selectedCuentaId, setSelectedCuentaId] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [resCxc, resAnt] = await Promise.all([
      cuentasPorCobrarController.listar({
        estado: estado !== 'TODAS' ? estado : undefined,
        solo_vencidas: soloVencidas || undefined,
        desde: desde || undefined,
        hasta: hasta || undefined
      }),
      cuentasPorCobrarController.antiguedad()
    ])
    if (resCxc.success) {
      setCuentas(resCxc.data || [])
    } else {
      toast.error('Error al cargar cartera', resCxc.message)
    }
    if (resAnt.success) {
      setAntiguedad(resAnt.data || [])
    }
    setLoading(false)
  }, [estado, soloVencidas, desde, hasta])

  useEffect(() => {
    loadData()
  }, [loadData])

  const kpis = useMemo(() => {
    let totalCartera = 0
    let totalCobrado = 0
    let saldoPendiente = 0
    let saldoVencido = 0
    const hoy = getTodayStr()

    cuentas.forEach((c) => {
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
  }, [cuentas])

  const handleExportGenerico = () => {
    if (cuentas.length === 0) {
      toast.info('Sin datos', 'No hay cuentas por cobrar para exportar.')
      return
    }
    const rows = cuentas.map((c) => ({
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
      desde: desde || undefined,
      hasta: hasta || undefined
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
        cell: ({ row }) => (
          <ActionCell>
            <ViewRowButton
              onClick={() => setSelectedCuentaId(row.original.id)}
              title="Ver cronograma, cobrar y auditar"
            />
          </ActionCell>
        ),
        enableColumnFilter: false,
        enableSorting: false
      },
      {
        accessorKey: 'venta_numero',
        header: 'Comprobante',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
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
            <span className="text-[10px] font-mono text-slate-400">
              {row.original.cliente_documento || ''}
            </span>
          </div>
        )
      },
      {
        accessorKey: 'fecha_emision',
        header: 'Emisión / Venc.',
        cell: ({ row }) => (
          <div className="font-mono text-xs">
            <div>{String(row.original.fecha_emision || '').slice(0, 10)}</div>
            <div className="text-[10px] text-slate-400">
              Vence: {String(row.original.fecha_vencimiento || '').slice(0, 10)}
            </div>
          </div>
        )
      },
      {
        accessorKey: 'cant_cuotas',
        header: 'Plazo',
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.cant_dias_credito}d / {row.original.cant_cuotas} cta(s)
          </span>
        )
      },
      {
        accessorKey: 'monto_total_visual',
        header: 'Total',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-bold">
            S/ {Number(row.original.monto_total_visual || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'monto_cobrado_visual',
        header: 'Cobrado',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-bold text-emerald-600">
            S/ {Number(row.original.monto_cobrado_visual || 0).toFixed(2)}
          </div>
        )
      },
      {
        accessorKey: 'saldo_pendiente_visual',
        header: 'Saldo Pend.',
        cell: ({ row }) => (
          <div className="text-right font-mono text-xs font-black text-rose-600">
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
    []
  )

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Cuentas por Cobrar"
        subtitle="Gestión de créditos otorgados, cronogramas de cuotas, cobranzas y antigüedad de cartera"
        icon={BanknotesIcon}
        actions={
          <>
            <RefreshButton onClick={loadData} loading={loading} title="Actualizar cartera" />
            <ExportExcelButton onClick={handleExportGenerico} label="Excel Resumen" />
            <ExportExcelButton onClick={handleExportDetallado} label="Excel Detallado" />
          </>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-[#01a59c]">
            <BanknotesIcon className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Cartera</span>
            <p className="text-lg font-black font-mono">S/ {kpis.totalCartera.toFixed(2)}</p>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
            <CheckCircleIcon className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Total Cobrado</span>
            <p className="text-lg font-black font-mono text-emerald-600">S/ {kpis.totalCobrado.toFixed(2)}</p>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600">
            <ClockIcon className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Saldo Pendiente</span>
            <p className="text-lg font-black font-mono text-amber-600">S/ {kpis.saldoPendiente.toFixed(2)}</p>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600">
            <ExclamationTriangleIcon className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Saldo Vencido</span>
            <p className="text-lg font-black font-mono text-rose-600">S/ {kpis.saldoVencido.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* Filtros y Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('cartera')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              tab === 'cartera' ? 'bg-[#01a59c] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
            }`}
          >
            Cartera de Créditos ({cuentas.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('antiguedad')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              tab === 'antiguedad' ? 'bg-[#01a59c] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
            }`}
          >
            Antigüedad de Saldos ({antiguedad.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="TODAS">Todos los estados</option>
            <option value="PENDIENTE">Pendientes</option>
            <option value="PARCIAL">Parciales</option>
            <option value="PAGADO">Pagados</option>
            <option value="ANULADO">Anulados</option>
          </select>

          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            title="Desde fecha emisión"
          />
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            title="Hasta fecha emisión"
          />

          <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={soloVencidas}
              onChange={(e) => setSoloVencidas(e.target.checked)}
            />
            Solo Vencidas
          </label>
        </div>
      </div>

      {/* Contenido Principal */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        {selectedCuentaId ? (
          <DetalleCuentaCobrarModal
            isOpen={Boolean(selectedCuentaId)}
            onClose={() => setSelectedCuentaId(null)}
            cuentaId={selectedCuentaId}
            onRefreshList={loadData}
          />
        ) : tab === 'cartera' ? (
          <DataTable data={cuentas} columns={columns} pagination={true} />
        ) : (
          <div className="p-4">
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
                  {antiguedad.length === 0 ? (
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
                          <div className="text-[10px] font-mono text-slate-400">{a.cliente_documento}</div>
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
          </div>
        )}
      </div>
    </div>
  )
}
