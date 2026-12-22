import { useEffect, useState } from 'react'
import { DocumentChartBarIcon } from '@heroicons/react/24/outline'
import reportesController from '../controllers/reportesController.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { exportToExcel, formatCurrency } from '../../../utils/exportExcel.js'
import { ExportExcelButton } from '../../../components/ui/ActionButtons.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { toast } from '../../../utils/toast.js'

const REPORTES = [
  { id: 'ventas', label: 'Reporte de Ventas', desc: 'Todas las ventas del período seleccionado.' },
  { id: 'productos', label: 'Reporte de Inventario', desc: 'Stock actual y valorización de productos.' },
  { id: 'clientes', label: 'Reporte de Clientes', desc: 'Listado completo de clientes registrados.' },
]

function getDefaultMonthRange() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate()
  return {
    desde: `${y}-${m}-01`,
    hasta: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
  }
}

export default function Reportes() {
  const branchId = useAuthStore((s) => s.user?.active_acceso?.branch_id)
  const defaultRange = getDefaultMonthRange()

  const [fechaDesde, setFechaDesde] = useState(defaultRange.desde)
  const [fechaHasta, setFechaHasta] = useState(defaultRange.hasta)
  const [selected, setSelected] = useState('ventas')
  const [loading, setLoading] = useState(false)

  const [ventasData, setVentasData] = useState({ totalPeriodo: 0, registros: [] })
  const [inventarioData, setInventarioData] = useState({
    totalProductos: 0,
    valorizacionInventario: 0,
    stockBajo: 0,
    registros: [],
  })
  const [clientesData, setClientesData] = useState({
    totalClientes: 0,
    clientesActivos: 0,
    registros: [],
  })

  useEffect(() => {
    let active = true
    setLoading(true)

    const fetchReporte = async () => {
      try {
        if (selected === 'ventas') {
          const res = await reportesController.getVentas({ desde: fechaDesde, hasta: fechaHasta })
          if (active && res) setVentasData(res)
        } else if (selected === 'productos') {
          const res = await reportesController.getInventario()
          if (active && res) setInventarioData(res)
        } else {
          const res = await reportesController.getClientes()
          if (active && res) setClientesData(res)
        }
      } catch (err) {
        console.error('Error cargando reporte:', err)
        if (active) toast.error('No se pudo cargar el reporte desde el servidor')
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchReporte()
    return () => {
      active = false
    }
  }, [selected, fechaDesde, fechaHasta, branchId])

  const handleExport = () => {
    if (selected === 'ventas') {
      const data = (ventasData.registros || []).map((v) => ({
        Número: v.numero,
        Fecha: v.fecha,
        Cliente: v.cliente,
        Total: v.total,
        Estado: v.estado,
        Tipo: v.tipo,
      }))
      exportToExcel(data, `ventas_${fechaDesde}_${fechaHasta}`, 'Ventas')
    } else if (selected === 'productos') {
      const data = (inventarioData.registros || []).map((p) => ({
        Código: p.codigo,
        Nombre: p.nombre,
        Categoría: p.categoria,
        Precio: p.precio,
        Stock: p.stock,
        Valorización: Number(p.valorizacion || 0).toFixed(2),
        Estado: p.estado,
      }))
      exportToExcel(data, 'inventario', 'Inventario')
    } else {
      const data = (clientesData.registros || []).map((c) => ({
        Documento: c.documento,
        Nombre: c.nombre,
        Email: c.email,
        Teléfono: c.telefono,
        Tipo: c.tipo,
        Estado: c.estado,
      }))
      exportToExcel(data, 'clientes', 'Clientes')
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reportes</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
          Genera y exporta reportes consolidados a Excel
        </p>
      </div>

      {/* Selector de reporte */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {REPORTES.map((r) => (
          <button
            key={r.id}
            onClick={() => setSelected(r.id)}
            className={`card text-left transition-all ${
              selected === r.id ? 'ring-2 ring-primary-500 border-primary-500' : 'hover:border-gray-300'
            }`}
          >
            <DocumentChartBarIcon
              className={`h-6 w-6 mb-2 ${selected === r.id ? 'text-primary-600' : 'text-gray-400'}`}
            />
            <p className="font-semibold text-gray-900 dark:text-white text-sm">{r.label}</p>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">{r.desc}</p>
          </button>
        ))}
      </div>

      {/* Filtros de período (solo ventas) */}
      {selected === 'ventas' && (
        <div className="card p-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-slate-300 mb-1">Desde</label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="input-field w-44"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-slate-300 mb-1">Hasta</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="input-field w-44"
            />
          </div>
          <div className="ml-auto text-right">
            <p className="text-xs text-gray-500 dark:text-slate-400">
              {loading ? 'Calculando...' : `Total del período (${ventasData.registros.length} reg.)`}
            </p>
            <p className="text-xl font-bold text-primary-700 dark:text-primary-400">
              {formatCurrency(ventasData.totalPeriodo)}
            </p>
          </div>
        </div>
      )}

      {selected === 'productos' && (
        <KpiSummary
          items={[
            { label: 'Total de productos', value: inventarioData.totalProductos, tone: 'default' },
            { label: 'Valorización inventario', value: inventarioData.valorizacionInventario, currency: true, tone: 'teal' },
            { label: 'Stock bajo', value: inventarioData.stockBajo, tone: 'danger' },
          ]}
        />
      )}

      {selected === 'clientes' && (
        <KpiSummary
          items={[
            { label: 'Total de clientes', value: clientesData.totalClientes, tone: 'default' },
            { label: 'Clientes activos', value: clientesData.clientesActivos, tone: 'teal' },
          ]}
        />
      )}

      <ExportExcelButton
        onClick={handleExport}
        disabled={loading}
        label="Exportar a Excel"
        title="Exportar reporte seleccionado a Excel"
      />
    </div>
  )
}
