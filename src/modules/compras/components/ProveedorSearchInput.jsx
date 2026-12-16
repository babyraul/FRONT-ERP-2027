import {
  ArrowPathIcon,
  CheckCircleIcon,
  XCircleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { useProveedorSmartSearch } from '../hooks/useProveedorSmartSearch.js'

export default function ProveedorSearchInput({ proveedor, setProveedor, disabled = false }) {
  const {
    docInput,
    sugerencias,
    showSugerencias,
    setShowSugerencias,
    loading,
    searchStatus,
    containerRef,
    handleInputChange,
    handleKeyDown,
    seleccionarProveedor,
    limpiarProveedor,
  } = useProveedorSmartSearch({ proveedor, setProveedor })

  const isProveedorNuevo =
    Boolean(proveedor?.isNuevo) ||
    proveedor?.source === 'externo' ||
    (proveedor?.id && String(proveedor.id).startsWith('temp_'))

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
          Proveedor *
        </label>
        {isProveedorNuevo && (
          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[10px] font-bold leading-none">
            NUEVO
          </span>
        )}
      </div>

      <div className="relative" ref={containerRef}>
        <div className="relative">
          <input
            type="text"
            value={docInput}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={() => sugerencias.length > 0 && setShowSugerencias(true)}
            disabled={disabled}
            autoComplete="off"
            placeholder="Ingrese RUC (11 dígitos) o Razón Social..."
            className={`w-full px-3.5 py-2.5 pr-16 bg-slate-50/60 dark:bg-slate-800/70 border-2 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none transition-all disabled:opacity-60 ${
              searchStatus === 'error' || searchStatus === 'not_found'
                ? 'border-rose-400 dark:border-rose-500'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          />

          <div className="absolute right-8 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
            {loading && <ArrowPathIcon className="h-4 w-4 animate-spin text-[#01a59c]" />}
            {searchStatus === 'success' && !loading && (
              <CheckCircleIcon className="h-4 w-4 text-emerald-500" title="Proveedor verificado" />
            )}
            {searchStatus === 'not_found' && !loading && (
              <XCircleIcon className="h-4 w-4 text-rose-500" title="No encontrado" />
            )}
          </div>

          {(docInput || proveedor) && !disabled && (
            <button
              type="button"
              onClick={limpiarProveedor}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors rounded-md cursor-pointer"
              title="Limpiar proveedor"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          )}
        </div>

        {showSugerencias && sugerencias.length > 0 && (
          <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {sugerencias.map((item, idx) => (
              <li
                key={item.id || idx}
                onMouseDown={(e) => {
                  e.preventDefault()
                  seleccionarProveedor({ ...item, isNuevo: false, source: 'local' })
                }}
                className="px-3.5 py-2.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {item.razon_social}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    RUC: {item.ruc}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {searchStatus === 'not_found' && !loading && (
        <p className="text-[11px] font-medium text-rose-500">
          No se encontró en la base local ni en SUNAT. Verifique el RUC (11 dígitos) o razón social.
        </p>
      )}
    </div>
  )
}
