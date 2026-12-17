import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
  MagnifyingGlassIcon,
  QrCodeIcon,
  TagIcon,
  ClockIcon
} from '@heroicons/react/24/outline'
import { productoController } from '../controllers/producto.js'
import { formatCurrency } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'
import {
  RefreshButton,
  ToolbarActionButton,
  SearchButton,
  ActionCell,
  ViewRowButton
} from '../../../components/ui/ActionButtons.jsx'
import { DataTable } from '../../../components/ui/DataTable.jsx'
import PageHeader from '../../../components/ui/PageHeader.jsx'
import { useRefresh } from '../../../hooks/useRefresh.js'

export default function ConsultadorPrecios() {
  const [query, setQuery] = useState('')
  const [catalogo, setCatalogo] = useState([])
  const [resultados, setResultados] = useState([])
  const [loading, setLoading] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [autoLimpiar, setAutoLimpiar] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const inputRef = useRef(null)
  const timerRef = useRef(null)
  const containerRef = useRef(null)

  const focusInput = useCallback(() => {
    setTimeout(() => inputRef.current?.focus(), 20)
  }, [])

  const cargarCatalogo = useCallback(async () => {
    setLoading(true)
    const res = await productoController.getPrecios({ activo: true, limit: 500 })
    setLoading(false)
    if (res.success) {
      setCatalogo(res.data || [])
    } else {
      toast.error('Error al cargar lista de precios', res.error)
    }
    focusInput()
  }, [focusInput])

  useEffect(() => {
    cargarCatalogo()
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [cargarCatalogo])

  const { isLoading, handleRefresh } = useRefresh(cargarCatalogo, loading)

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
      focusInput()
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [focusInput])

  const programarAutoLimpieza = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (!autoLimpiar) return
    timerRef.current = setTimeout(() => {
      setResultados([])
      setHasSearched(false)
      setQuery('')
      focusInput()
    }, 6000)
  }, [autoLimpiar, focusInput])

  const buscar = async (texto) => {
    const term = texto.trim()
    if (!term) {
      setResultados([])
      setHasSearched(false)
      focusInput()
      return
    }

    setLoading(true)
    const res = await productoController.getPrecios({ q: term, activo: true, limit: 50 })
    setLoading(false)
    setHasSearched(true)

    if (res.success) {
      setResultados(res.data || [])
      setQuery('')
      programarAutoLimpieza()
    } else {
      toast.error('Error al consultar', res.error)
    }
    focusInput()
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    buscar(query)
  }

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen()
      } else if (document.fullscreenElement) {
        await document.exitFullscreen()
      }
    } catch {
      // Ignorar si el navegador bloquea fullscreen
    }
  }

  const seleccionarDestacado = useCallback((item) => {
    setResultados([item])
    setHasSearched(true)
    programarAutoLimpieza()
    focusInput()
  }, [programarAutoLimpieza, focusInput])

  const columns = useMemo(() => [
    {
      accessorKey: 'producto_codigo',
      header: 'Código',
      cell: ({ getValue }) => (
        <span className="text-slate-500">{getValue() || '—'}</span>
      )
    },
    {
      accessorKey: 'producto_nombre',
      header: 'Producto',
      cell: ({ getValue }) => (
        <span className="font-bold text-slate-800 dark:text-white">{getValue()}</span>
      )
    },
    {
      accessorKey: 'presentacion_nombre',
      header: 'Presentación',
      cell: ({ row }) => (
        <span className="text-slate-600 dark:text-slate-300">
          {row.original.presentacion_nombre} ({row.original.unidad_medida_id} x{row.original.multiplica_por})
        </span>
      )
    },
    {
      accessorKey: 'cod_barra',
      header: 'Cód. Barras',
      cell: ({ getValue }) => (
        <span className="text-slate-500">{getValue() || '—'}</span>
      )
    },
    {
      accessorKey: 'precio_venta',
      header: 'P. Venta',
      meta: { cellClassName: 'text-right' },
      cell: ({ getValue }) => (
        <span className="font-black text-emerald-600 dark:text-emerald-400">
          {formatCurrency(Number(getValue() || 0))}
        </span>
      )
    },
    {
      id: 'acciones',
      header: 'Acciones',
      enableColumnFilter: false,
      cell: ({ row }) => (
        <ActionCell>
          <ViewRowButton
            title="Ver precio destacado"
            onClick={() => seleccionarDestacado(row.original)}
          />
        </ActionCell>
      )
    }
  ], [seleccionarDestacado])

  const destacado = hasSearched ? (resultados[0] || null) : null
  const tablaItems = hasSearched ? resultados.slice(1) : catalogo

  return (
    <div
      ref={containerRef}
      className={`space-y-6 p-6${isFullscreen ? 'bg-slate-100 dark:bg-slate-950 overflow-y-auto' : ''
        }`}
    >
      {/* Barra superior */}
      <PageHeader
        title="Lista y Consultador de Precios"
        subtitle={`Escanea el código de barras o consulta la lista completa de productos (${catalogo.length})`}
        actions={
          <>
            <RefreshButton onClick={handleRefresh} loading={isLoading} title="Recargar lista de precios" />
            <ToolbarActionButton
              type="button"
              icon={ClockIcon}
              variant={autoLimpiar ? 'primary' : 'secondary'}
              onClick={() => {
                setAutoLimpiar((v) => !v)
                focusInput()
              }}
              title="Vuelve a la lista general automáticamente después de 6 segundos"
              label={`Auto-limpiar (6s): ${autoLimpiar ? 'ON' : 'OFF'}`}
            />
            <ToolbarActionButton
              type="button"
              icon={isFullscreen ? ArrowsPointingInIcon : ArrowsPointingOutIcon}
              onClick={toggleFullscreen}
              label={isFullscreen ? 'Salir Tótem' : 'Modo Tótem'}
            />
          </>
        }
      />

      {/* Buscador principal */}
      <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-4 border border-white/70 dark:border-slate-800/80">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#01a59c]" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Escanea el código de barras o escribe nombre/código y presiona Enter..."
              className="w-full pl-11 pr-4 py-3 text-sm sm:text-base font-semibold rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-[#01a59c] transition-colors"
              autoFocus
            />
          </div>
          {hasSearched && (
            <ToolbarActionButton
              type="button"
              label="Ver Todos"
              className="shrink-0"
              onClick={() => {
                setResultados([])
                setHasSearched(false)
                setQuery('')
                focusInput()
              }}
            />
          )}
          <SearchButton
            type="submit"
            loading={loading}
            label={loading ? 'Buscando...' : 'Consultar'}
            title="Consultar precio"
          />
        </div>
      </form>

      {/* Resultado destacado tras escanear o seleccionar */}
      {hasSearched && (
        destacado ? (
          <div className="glass-card rounded-3xl p-6 border-2 border-[#01a59c]/40 shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold uppercase bg-teal-50 dark:bg-teal-950/50 text-[#01a59c] border border-teal-200/70 dark:border-teal-800">
                    {destacado.presentacion_nombre} ({destacado.unidad_medida_id} x{destacado.multiplica_por})
                  </span>
                  {destacado.cod_barra && (
                    <span className="px-2.5 py-1 rounded-lg text-xs  bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      SKU: {destacado.cod_barra}
                    </span>
                  )}
                  {destacado.categoria_nombre && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      • {destacado.categoria_nombre}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {destacado.producto_nombre}
                </h2>
              </div>

              <div className="text-left md:text-right shrink-0 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl px-6 py-4">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Precio de Venta
                </span>
                <span className="text-4xl sm:text-5xl font-black  text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(Number(destacado.precio_venta || 0))}
                </span>
              </div>
            </div>

            {(Number(destacado.precio_mayor || 0) > 0 || Number(destacado.precio_especial || 0) > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-200/70 dark:border-slate-800">
                {Number(destacado.precio_mayor || 0) > 0 && (
                  <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                      Precio Por Mayor
                    </span>
                    <span className="text-lg font-black  text-slate-800 dark:text-white">
                      {formatCurrency(Number(destacado.precio_mayor))}
                    </span>
                  </div>
                )}
                {Number(destacado.precio_especial || 0) > 0 && (
                  <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                      Precio Especial
                    </span>
                    <span className="text-lg font-black  text-slate-800 dark:text-white">
                      {formatCurrency(Number(destacado.precio_especial))}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : !isLoading ? (
          <div className="glass-card rounded-3xl p-8 text-center border border-white/70 dark:border-slate-800/80">
            <TagIcon className="h-10 w-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Producto no encontrado
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Intenta escanear nuevamente o buscar con otro nombre/código.
            </p>
          </div>
        ) : null
      )}

      {/* Tabla completa de productos / coincidencias adicionales */}
      <DataTable
        data={tablaItems}
        columns={columns}
        loading={isLoading}
        getRowId={(row) => String(row.presentacion_id)}
        emptyMessage={
          hasSearched
            ? 'No hay coincidencias adicionales.'
            : 'No hay productos disponibles en la lista de precios.'
        }
      />
    </div>
  )
}
