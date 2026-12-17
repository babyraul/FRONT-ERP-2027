import { useRef, useState } from 'react'
import FloatingMenu from './FloatingMenu.jsx'

const TONE_STYLES = {
  default: {
    row: 'bg-slate-50/90 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/60',
    icon: 'bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
  },
  slate: {
    row: 'bg-slate-50/90 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700/60',
    icon: 'bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
  },
  blue: {
    row: 'bg-slate-100/80 dark:bg-slate-800/70 hover:bg-slate-200/70 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/70',
    icon: 'bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300',
  },
  teal: {
    row: 'bg-teal-50/75 dark:bg-teal-950/30 hover:bg-teal-100/80 dark:hover:bg-teal-950/50 text-teal-900 dark:text-teal-200 border border-teal-200/60 dark:border-teal-800/50',
    icon: 'bg-teal-100/80 dark:bg-teal-900/50 text-[#018e86] dark:text-[#01a59c]',
  },
  emerald: {
    row: 'bg-emerald-50/75 dark:bg-emerald-950/30 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border border-emerald-200/60 dark:border-emerald-800/50',
    icon: 'bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400',
  },
  amber: {
    row: 'bg-amber-50/75 dark:bg-amber-950/30 hover:bg-amber-100/80 dark:hover:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-200/60 dark:border-amber-800/50',
    icon: 'bg-amber-100/80 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400',
  },
  rose: {
    row: 'bg-rose-50/80 dark:bg-rose-950/30 hover:bg-rose-100/80 dark:hover:bg-rose-950/50 text-rose-800 dark:text-rose-200 border border-rose-200/70 dark:border-rose-800/50',
    icon: 'bg-rose-100/80 dark:bg-rose-900/50 text-rose-700 dark:text-rose-400',
  },
}

/**
 * Botón desplegable de acciones de fila con menú flotante estándar (FloatingMenu en Portal).
 *
 * @param {string} title - Tooltip del botón disparador
 * @param {string} menuTitle - Título de cabecera del menú desplegable
 * @param {Array<{ label: string, icon: Component, tone?: string, onClick: Function, badge?: string|number, visible?: boolean }>} items
 */
export default function RowActionMenu({
  title = 'Acciones',
  menuTitle = 'Opciones',
  items = [],
}) {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef(null)

  const visibleItems = items.filter((item) => item && item.visible !== false)
  if (visibleItems.length === 0) return null

  return (
    <div className="flex items-center justify-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setIsOpen((prev) => !prev)
        }}
        className={`w-7 h-7 rounded-lg flex flex-col justify-between p-1.5 cursor-pointer bg-white dark:bg-zinc-900/40 hover:bg-slate-50 dark:hover:bg-white/10 border ${
          isOpen
            ? 'border-[#01a59c] ring-2 ring-[#01a59c]/30'
            : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
        } transition-all relative active:scale-90`}
        title={title}
      >
        <div className="h-[2px] w-full rounded bg-orange-400" />
        <div className="h-[2px] w-full rounded bg-cyan-400" />
        <div className="h-[2px] w-full rounded bg-emerald-400" />
      </button>

      <FloatingMenu
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        anchorRef={triggerRef}
        className="gap-1"
      >
        <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800/80 mb-0.5">
          {menuTitle}
        </div>

        {visibleItems.map((item, idx) => {
          const tone = TONE_STYLES[item.tone] || TONE_STYLES.default
          const Icon = item.icon
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setIsOpen(false)
                item.onClick?.()
              }}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-semibold rounded-lg ${tone.row} transition-colors cursor-pointer text-left`}
            >
              {Icon && (
                <div className={`w-6 h-6 rounded-md ${tone.icon} flex items-center justify-center shrink-0`}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
              )}
              <span className="flex-1 truncate">{item.label}</span>
              {item.badge !== undefined && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </FloatingMenu>
    </div>
  )
}
