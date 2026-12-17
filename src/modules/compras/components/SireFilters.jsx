import { MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'

const ESTADOS = [
  { value: 'TODOS', label: 'Todos' },
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'CONCILIADO', label: 'Conciliados' },
]

const TIPOS_COMPROBANTE = [
  { value: '01', label: 'Factura (01)' },
  { value: '03', label: 'Boleta (03)' },
  { value: '07', label: 'Nota de Crédito (07)' },
  { value: '08', label: 'Nota de Débito (08)' },
]

const MONEDAS = [
  { value: 'PEN', label: 'Soles (PEN)' },
  { value: 'USD', label: 'Dólares (USD)' },
]

export default function SireFilters({
  periodoMMAAAA,
  onPeriodoChange,
  estadoFiltro,
  onEstadoChange,
  tipoComprobante,
  onTipoComprobanteChange,
  moneda,
  onMonedaChange,
  busqueda,
  onBusquedaChange,
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {/* Período */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Período (MM/AAAA)
          </label>
          <input
            type="text"
            value={periodoMMAAAA}
            onChange={(e) => onPeriodoChange(e.target.value)}
            placeholder="MM/AAAA"
            maxLength={7}
            className="w-32 px-3 py-2 bg-slate-50/70 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none"
          />
        </div>

        {/* Selector segmentado de estado */}
        <div className="inline-flex p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80">
          {ESTADOS.map((item) => {
            const active = estadoFiltro === item.value
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onEstadoChange(item.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${active
                  ? 'bg-[#01a59c] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
