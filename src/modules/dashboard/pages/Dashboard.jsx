import { useEffect, useState } from 'react'
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts'
import dashboardController from '../controllers/dashboardController.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { formatCurrency } from '../../../utils/exportExcel.js'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { toast } from '../../../utils/toast.js'

const EMPTY_DATA = {
  kpis: {
    totalVentasMes: 0,
    cantidadComprobantesMes: 0,
    ventasPendientes: 0,
    productosStockBajo: 0,
    clientesActivos: 0,
    totalClientes: 0,
  },
  ventasMensuales: [],
  ventasDiarias: [],
  ultimasVentas: [],
}

export default function Dashboard() {
  const branchId = useAuthStore((s) => s.user?.active_acceso?.branch_id)
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    dashboardController
      .getResumen()
      .then((res) => {
        if (active && res) setData({ ...EMPTY_DATA, ...res })
      })
      .catch((err) => {
        console.error('Error cargando dashboard:', err)
        if (active) toast.error('No se pudo cargar el resumen del dashboard')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [branchId])

  const { kpis, ventasMensuales, ventasDiarias, ultimasVentas } = data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
          Resumen general del negocio en tiempo real
        </p>
      </div>

      {/* KPIs */}
      <KpiSummary
        items={[
          {
            label: 'Ventas del mes',
            value: kpis.totalVentasMes,
            currency: true,
            sub: `${kpis.cantidadComprobantesMes} comprobantes`,
            tone: 'default',
          },
          { label: 'Cuentas por cobrar', value: kpis.ventasPendientes, sub: 'pendientes', tone: 'muted' },
          { label: 'Productos stock bajo', value: kpis.productosStockBajo, sub: 'revisar inventario', tone: 'danger' },
          {
            label: 'Clientes activos',
            value: kpis.clientesActivos,
            sub: `de ${kpis.totalClientes} total`,
            tone: 'teal',
          },
        ]}
      />

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-base font-semibold text-gray-800 dark:text-slate-100 mb-4">
            Ventas últimos 6 meses
          </h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={ventasMensuales}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `S/ ${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Legend />
              <Bar dataKey="ventas" name="Ventas" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h2 className="text-base font-semibold text-gray-800 dark:text-slate-100 mb-4">
            Ventas diarias del mes
          </h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={ventasDiarias}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="fecha" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `S/ ${v.toFixed(0)}`} />
              <Tooltip formatter={(v) => formatCurrency(v)} />
              <Line
                type="monotone"
                dataKey="total"
                name="Total"
                stroke="#2563eb"
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Últimas ventas */}
      <div className="table-container p-5">
        <h2 className="text-base font-semibold text-slate-800 dark:text-white mb-4">Últimas ventas</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead className="table-thead">
              <tr>
                <th className="px-4 py-3 text-left">Comprobante</th>
                <th className="px-4 py-3 text-left">Cliente</th>
                <th className="px-4 py-3 text-left">Fecha</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
              {loading && ultimasVentas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-gray-400">
                    Cargando datos...
                  </td>
                </tr>
              ) : ultimasVentas.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-gray-400">
                    No hay ventas registradas en esta sede.
                  </td>
                </tr>
              ) : (
                ultimasVentas.map((v) => (
                  <tr key={v.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-2.5 text-xs text-gray-600 dark:text-slate-300">{v.numero}</td>
                    <td className="px-4 py-2.5 text-gray-800 dark:text-slate-200">{v.cliente}</td>
                    <td className="px-4 py-2.5 text-gray-500 dark:text-slate-400">{v.fecha}</td>
                    <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(v.total)}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={
                          v.estado === 'pagado' || v.estado === 'emitido'
                            ? 'badge-green'
                            : v.estado === 'pendiente' || v.estado === 'parcial'
                              ? 'badge-yellow'
                              : 'badge-red'
                        }
                      >
                        {v.estado}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
