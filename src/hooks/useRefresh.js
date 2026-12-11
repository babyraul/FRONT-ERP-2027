import { useState, useCallback, useRef } from 'react'

/**
 * Hook estándar de recarga para pages del ERP (patrón Productos.jsx).
 * Evita doble clic concurrente y asegura una animación mínima visible (350ms)
 * tanto en RefreshButton como en DataTable / ListSkeleton.
 */
export function useRefresh(fetchFn, externalLoading = false, minDurationMs = 350) {
  const [isRefreshing, setIsRefreshing] = useState(false)
  const inFlightRef = useRef(false)
  const isLoading = Boolean(externalLoading || isRefreshing)

  const handleRefresh = useCallback(async () => {
    if (inFlightRef.current || externalLoading) return
    inFlightRef.current = true
    setIsRefreshing(true)
    try {
      const [res] = await Promise.all([
        Promise.resolve(fetchFn()),
        new Promise((resolve) => setTimeout(resolve, minDurationMs))
      ])
      return res
    } finally {
      inFlightRef.current = false
      setIsRefreshing(false)
    }
  }, [fetchFn, externalLoading, minDurationMs])

  return { isRefreshing, isLoading, handleRefresh }
}
