import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { ChevronUpDownIcon, CheckIcon, MagnifyingGlassIcon } from '@heroicons/react/20/solid'

/**
 * Componente SearchableSelect
 * Selector con caja de búsqueda en tiempo real, scroll optimizado y soporte dark mode.
 */
export default function SearchableSelect({
  label,
  options = [],
  value,
  onChange,
  placeholder = 'Seleccione una opción...',
  emptyOptionLabel = '-- Ninguno / Vacío --',
  allowEmpty = true,
  disabled = false,
  error = '',
  className = ''
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [coords, setCoords] = useState(null)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)

  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords(null)
      return
    }
    const updatePosition = () => {
      const el = triggerRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const menuHeight = menuRef.current?.offsetHeight || 280
      const openUp = rect.bottom + menuHeight + 8 > window.innerHeight && rect.top > menuHeight
      const top = openUp ? Math.max(8, rect.top - menuHeight - 6) : rect.bottom + 6
      const width = Math.max(rect.width, 220)
      const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8)
      setCoords({ top, left, width })
    }
    updatePosition()
    const raf = requestAnimationFrame(updatePosition)
    return () => cancelAnimationFrame(raf)
  }, [isOpen, search])

  // Cerrar al hacer click fuera, Escape o resize
  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        (!menuRef.current || !menuRef.current.contains(e.target))
      ) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false)
    }
    const handleScrollOrResize = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return
      setIsOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleScrollOrResize)
    window.addEventListener('scroll', handleScrollOrResize, true)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleScrollOrResize)
      window.removeEventListener('scroll', handleScrollOrResize, true)
    }
  }, [isOpen])

  // Filtrar opciones
  const filteredOptions = options.filter(opt => {
    const text = (opt.label || opt.nombre || opt.descripcion || '').toLowerCase()
    const sub = (opt.sublabel || opt.codigo || '').toLowerCase()
    const q = search.toLowerCase()
    return text.includes(q) || sub.includes(q)
  })

  // Encontrar la opción activa
  const selectedOption = options.find(opt => String(opt.value) === String(value))

  const handleSelect = (val) => {
    onChange(val)
    setIsOpen(false)
    setSearch('')
  }

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between">
          <span>{label}</span>
          {error && <span className="text-[11px] text-rose-500 font-semibold">{error}</span>}
        </label>
      )}

      {/* Botón Disparador */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between px-2.5 py-1.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 rounded-xl text-left text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 transition-all disabled:opacity-50 cursor-pointer ${error
          ? 'border-rose-400 dark:border-rose-500/80 focus:ring-rose-400/20'
          : 'border-slate-200 dark:border-slate-700 focus:border-[#01a59c] focus:ring-[#01a59c]/20'
          }`}
      >
        <span className="truncate block">
          {selectedOption ? (
            <span className="text-slate-900 dark:text-white font-medium">
              {selectedOption.label || selectedOption.nombre || selectedOption.descripcion}
              {selectedOption.sublabel && (
                <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5 ">
                  ({selectedOption.sublabel})
                </span>
              )}
            </span>
          ) : (
            <span className="text-slate-400 font-normal">{placeholder}</span>
          )}
        </span>
        <ChevronUpDownIcon className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0 ml-1.5" />
      </button>

      {/* Menú Desplegable en Portal para evitar recortes de overflow en tablas */}
      {isOpen && createPortal(
        <div
          ref={menuRef}
          data-searchable-select-menu="true"
          style={{
            position: 'fixed',
            top: `${coords?.top ?? -9999}px`,
            left: `${coords?.left ?? -9999}px`,
            width: coords?.width ? `${coords.width}px` : undefined,
            zIndex: 99999,
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden ring-1 ring-black/10 dark:ring-white/10"
        >
          {/* Caja de Búsqueda Escrita */}
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 relative bg-slate-50/70 dark:bg-slate-800/40">
            <MagnifyingGlassIcon className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              placeholder="Escribe para buscar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-lg border border-slate-200 dark:border-slate-700 outline-none focus:border-[#01a59c] focus:ring-1 focus:ring-[#01a59c]"
            />
          </div>

          {/* Lista de Resultados */}
          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
            {allowEmpty && (
              <button
                type="button"
                onClick={() => handleSelect('')}
                className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between transition-colors ${!value
                  ? 'bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] dark:text-teal-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
              >
                <span>{emptyOptionLabel}</span>
                {!value && <CheckIcon className="h-4 w-4 text-[#01a59c] dark:text-teal-400" />}
              </button>
            )}

            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between transition-colors cursor-pointer ${isSelected
                      ? 'bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] dark:text-teal-400 font-semibold'
                      : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                  >
                    <span className="truncate">
                      {opt.label || opt.nombre || opt.descripcion}
                      {opt.sublabel && (
                        <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5 ">
                          [{opt.sublabel}]
                        </span>
                      )}
                    </span>
                    {isSelected && <CheckIcon className="h-4 w-4 text-[#01a59c] dark:text-teal-400 shrink-0 ml-2" />}
                  </button>
                )
              })
            ) : (
              <div className="px-3 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                No se encontraron opciones.
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
