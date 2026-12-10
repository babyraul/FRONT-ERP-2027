/**
 * Skeleton global reutilizable para listas, tablas y tarjetas en carga/actualización.
 */
export default function ListSkeleton({ rows = 4, columns = 1, className = '' }) {
  const gridClass = columns === 2
    ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
    : columns === 3
      ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5'
      : 'space-y-2.5'

  return (
    <div className={`${gridClass} ${className}`.trim()} aria-busy="true" aria-label="Cargando">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 animate-pulse space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-700/70" />
            <div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-700/70" />
          </div>
          <div className="h-3 w-3/4 rounded bg-slate-200/80 dark:bg-slate-700/50" />
          <div className="h-3 w-1/2 rounded bg-slate-200/70 dark:bg-slate-700/40" />
        </div>
      ))}
    </div>
  )
}
