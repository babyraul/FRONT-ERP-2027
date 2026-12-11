const TONE_CLASSES = {
  default: 'text-slate-800 dark:text-slate-100',
  teal: 'text-teal-700 dark:text-teal-400',
  muted: 'text-slate-600 dark:text-slate-300',
  danger: 'text-red-700 dark:text-red-400'
}

const GRID_CLASSES = {
  1: 'grid-cols-1',
  2: 'grid-cols-2 divide-x',
  3: 'grid-cols-1 sm:grid-cols-3 sm:divide-x',
  4: 'grid-cols-2 lg:grid-cols-4 lg:divide-x',
  5: 'grid-cols-2 lg:grid-cols-5 lg:divide-x'
}

function formatKpiValue(value, currency) {
  if (currency && typeof value === 'number' && !Number.isNaN(value)) {
    return value.toLocaleString('es-PE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }
  return value
}

export function KpiSummary({ items = [], className = '' }) {
  if (!items.length) return null

  const gridClass = GRID_CLASSES[items.length] || GRID_CLASSES[4]

  return (
    <div className={`grid ${gridClass} gap-y-4 divide-slate-200 dark:divide-slate-700 ${className}`}>
      {items.map((item) => {
        const prefix = item.prefix !== undefined ? item.prefix : item.currency ? 'S/' : undefined
        const formattedValue = formatKpiValue(item.value, item.currency)
        const colorClass = item.color || TONE_CLASSES[item.tone] || TONE_CLASSES.default
        const isInteractive = typeof item.onClick === 'function'
        const Tag = isInteractive ? 'button' : 'div'
        const interactiveClass = isInteractive
          ? `cursor-pointer transition-opacity focus:outline-none ${
              item.active === false ? 'opacity-65 hover:opacity-100' : 'opacity-100'
            }`
          : ''
        const labelActiveClass =
          isInteractive && item.active
            ? 'underline decoration-2 underline-offset-4 decoration-[#01a59c]'
            : ''

        return (
          <Tag
            key={item.label}
            {...(isInteractive ? { type: 'button', onClick: item.onClick } : {})}
            className={`text-center px-4 ${interactiveClass}`}
          >
            <span className={`text-sm font-medium text-slate-500 dark:text-slate-400 ${labelActiveClass}`}>
              {item.label}
            </span>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${colorClass}`}>
              {prefix && <span className="text-sm font-normal text-slate-400 mr-1">{prefix}</span>}
              {formattedValue}
              {item.suffix && <span className="text-sm font-normal text-slate-400 ml-1">{item.suffix}</span>}
            </p>
            {item.sub && (
              <span className="block mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                {item.sub}
              </span>
            )}
          </Tag>
        )
      })}
    </div>
  )
}

export default KpiSummary
