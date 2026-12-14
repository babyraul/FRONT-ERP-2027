import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react'
import {
  MagnifyingGlassIcon,
  ChevronDownIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'
import ListSkeleton from '../../../components/ui/ListSkeleton.jsx'

function flattenProductosPos(productos = []) {
  const list = []

  productos.forEach((prod) => {
    if (prod.activo === false || prod.es_vendible === false) return

    if (prod.presentaciones && prod.presentaciones.length > 0) {
      prod.presentaciones.forEach((pres) => {
        if (pres.activo === false) return
        const unidadMedidaId = pres.unidad_medida_id || prod.unidad_medida_id || 'NIU'
        const unidadMedidaDesc = pres.unidad_medida_descripcion || prod.unidad_medida_descripcion || unidadMedidaId
        list.push({
          uniqueId: `${prod.id}-${pres.id}`,
          producto_id: prod.id,
          presentacion_id: pres.id,
          nombre_producto: prod.nombre,
          nombre_presentacion: pres.nombre,
          nombre_completo: `${prod.nombre} ${pres.nombre} ${unidadMedidaId}`.trim().toUpperCase(),
          precio: Number(pres.precio_venta || prod.precio_venta || 0),
          precio_costo: Number(pres.precio_costo || prod.precio_costo || 0),
          precio_mayor: Number(pres.precio_mayor || 0),
          cantidad_minima_mayor: Number(pres.cantidad_minima_mayor || 0),
          precio_especial: Number(pres.precio_especial || 0),
          cantidad_minima_especial: Number(pres.cantidad_minima_especial || 0),
          stock: Number(pres.stock_actual ?? prod.stock_actual ?? prod.stock ?? 0),
          codigo: prod.codigo || '',
          codigo_barra: pres.cod_barra || prod.codigo_barra || '',
          codigos_barra_busqueda: [pres.cod_barra, prod.codigo_barra].filter(Boolean).join(','),
          palabra_clave: prod.palabra_clave || '',
          unidad_medida_id: unidadMedidaId,
          unidad_medida: unidadMedidaId,
          unidad_medida_descripcion: unidadMedidaDesc,
          tipo_afectacion_igv: String(prod.tipo_tributo_id || prod.tipo_tributo || '10'),
          tipo_tributo_id: String(prod.tipo_tributo_id || prod.tipo_tributo || '10'),
          es_facturable: prod.es_facturable !== false && prod.es_facturable !== 0 && prod.es_facturable !== '0',
          es_combo: Boolean(prod.es_combo),
          tipo_stock_id: prod.tipo_stock_id || prod.tipo_stock || 'GENERAL',
          presentaciones_disponibles: prod.presentaciones
        })
      })
    } else {
      const unidadMedidaId = prod.unidad_medida_id || 'NIU'
      const unidadMedidaDesc = prod.unidad_medida_descripcion || unidadMedidaId
      list.push({
        uniqueId: `${prod.id}-base`,
        producto_id: prod.id,
        presentacion_id: null,
        nombre_producto: prod.nombre,
        nombre_presentacion: 'PRINCIPAL',
        nombre_completo: `${prod.nombre} PRINCIPAL ${unidadMedidaId}`.trim().toUpperCase(),
        precio: Number(prod.precio_venta || 0),
        precio_costo: Number(prod.precio_costo || 0),
        precio_mayor: Number(prod.precio_mayor || 0),
        cantidad_minima_mayor: Number(prod.cantidad_minima_mayor || 0),
        precio_especial: Number(prod.precio_especial || 0),
        cantidad_minima_especial: Number(prod.cantidad_minima_especial || 0),
        stock: Number(prod.stock_actual ?? prod.stock ?? 0),
        codigo: prod.codigo || '',
        codigo_barra: prod.codigo_barra || '',
        codigos_barra_busqueda: prod.codigo_barra || '',
        palabra_clave: prod.palabra_clave || '',
        unidad_medida_id: unidadMedidaId,
        unidad_medida: unidadMedidaId,
        unidad_medida_descripcion: unidadMedidaDesc,
        tipo_afectacion_igv: String(prod.tipo_tributo_id || prod.tipo_tributo || '10'),
        tipo_tributo_id: String(prod.tipo_tributo_id || prod.tipo_tributo || '10'),
        es_facturable: prod.es_facturable !== false && prod.es_facturable !== 0 && prod.es_facturable !== '0',
        es_combo: Boolean(prod.es_combo),
        tipo_stock_id: prod.tipo_stock_id || prod.tipo_stock || 'GENERAL',
        presentaciones_disponibles: []
      })
    }
  })

  list.sort((a, b) => {
    if (a.es_combo && !b.es_combo) return -1
    if (!a.es_combo && b.es_combo) return 1
    return a.nombre_completo.localeCompare(b.nombre_completo)
  })

  return list
}

function esCoincidenciaExactaCodigo(item, termLower) {
  if (!termLower) return false
  if (item.codigo && item.codigo.trim().toLowerCase() === termLower) return true
  const tokens = String(item.codigos_barra_busqueda || item.codigo_barra || '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
  return tokens.includes(termLower)
}

export default function ProductosList({
  productos = [],
  loading = false,
  ultimaBusqueda = '',
  onBuscar,
  onAgregarItem
}) {
  const [busqueda, setBusqueda] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const inputRef = useRef(null)
  const rowRefs = useRef([])

  // Aplanar únicamente los productos devueltos por el servidor (evita recorrer 20k+ en cliente)
  const itemsDisponibles = useMemo(() => flattenProductosPos(productos), [productos])

  useEffect(() => {
    setSelectedIndex(-1)
  }, [productos])

  useEffect(() => {
    if (selectedIndex < 0) return
    const rowEl = rowRefs.current[selectedIndex]
    if (rowEl && typeof rowEl.scrollIntoView === 'function') {
      rowEl.scrollIntoView({ block: 'nearest' })
    }
  }, [selectedIndex])

  const ejecutarBusqueda = useCallback(async (terminoRaw) => {
    if (!onBuscar) return
    const termino = String(terminoRaw || '').trim()
    const res = await onBuscar(termino)
    if (!res || !res.success || !termino) return

    const itemsRespuesta = flattenProductosPos(res.data || [])
    const termLower = termino.toLowerCase()
    const matchesExactos = itemsRespuesta.filter((it) => esCoincidenciaExactaCodigo(it, termLower))
    if (matchesExactos.length === 1) {
      onAgregarItem(matchesExactos[0])
      setBusqueda('')
      setSelectedIndex(-1)
    } else {
      setSelectedIndex(-1)
    }
  }, [onBuscar, onAgregarItem])

  // Manejo de atajos de teclado: Enter busca; solo auto-agrega si hay 1 sola opción o selección explícita
  const lastKeyTimeRef = useRef(0)
  const handleKeyDown = async (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (itemsDisponibles.length === 0) return
      setSelectedIndex((prev) => (prev < itemsDisponibles.length - 1 ? prev + 1 : prev))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1))
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setBusqueda('')
      setSelectedIndex(-1)
      if (ultimaBusqueda !== '' && onBuscar) {
        onBuscar('')
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const now = Date.now()
      if (now - lastKeyTimeRef.current < 250) {
        console.warn('[ProductosList] Enter ignorado por debounce', now - lastKeyTimeRef.current)
        return
      }
      lastKeyTimeRef.current = now

      const termino = busqueda.trim()
      if (onBuscar && termino !== ultimaBusqueda) {
        await ejecutarBusqueda(termino)
        return
      }

      if (loading || itemsDisponibles.length === 0) return

      // Si hay una única coincidencia visible, cada Enter la agrega al carrito
      if (itemsDisponibles.length === 1) {
        onAgregarItem(itemsDisponibles[0])
        return
      }

      // Si el texto ingresado coincide exactamente con un único código o código de barras
      if (termino !== '') {
        const matchesExactos = itemsDisponibles.filter((it) => esCoincidenciaExactaCodigo(it, termino.toLowerCase()))
        if (matchesExactos.length === 1) {
          onAgregarItem(matchesExactos[0])
          setBusqueda('')
          setSelectedIndex(-1)
          return
        }
      }

      // Con múltiples opciones, solo agregar si el usuario seleccionó explícitamente con flechas
      if (selectedIndex >= 0 && itemsDisponibles[selectedIndex]) {
        onAgregarItem(itemsDisponibles[selectedIndex])
      }
    }
  }

  // Atajo global F2 para enfocar el buscador
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if (e.key === 'F2') {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  // Handler con protección contra doble click en la fila
  const lastClickRef = useRef({ id: null, time: 0 })
  const handleRowClick = (e, item) => {
    e.preventDefault()
    e.stopPropagation()
    const now = Date.now()
    if (lastClickRef.current.id === item.uniqueId && now - lastClickRef.current.time < 250) {
      console.warn('[ProductosList] Click duplicado ignorado para:', item.uniqueId)
      return
    }
    lastClickRef.current = { id: item.uniqueId, time: now }
    console.group(`👆 [ProductosList] Click en producto: ${item.nombre_completo}`)
    console.log('🔑 UniqueId:', item.uniqueId)
    console.log('📦 Producto ID:', item.producto_id)
    console.log('🏷️ Presentación ID:', item.presentacion_id)
    console.log('✨ Es Combo:', item.es_combo)
    console.log('💰 Precio Unitario:', item.precio)
    console.log('📊 Stock Actual:', item.stock)
    console.log('📐 Unidad Medida:', item.unidad_medida_id)
    console.log('🏛️ Afectación IGV:', item.tipo_afectacion_igv)
    console.groupEnd()
    onAgregarItem(item)
  }

  return (
    <div className="flex flex-col h-full dark:bg-slate-900/70 backdrop-blur-md rounded-2xl border dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Buscador de Producto (búsqueda en servidor con Enter) */}
      <div className="my-2 mx-1 border-b border-slate-200/60 dark:border-slate-800 space-y-1">
        <div className="relative flex items-center gap-1.5">
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              placeholder="Buscar por nombre, código o barras y presione Enter... (F2)"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setSelectedIndex(-1)
              }}
              onKeyDown={handleKeyDown}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl pl-10 pr-8 py-2 text-sm text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-[#01a59c] shadow-xs"
            />
            <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            {(busqueda || ultimaBusqueda) && (
              <button
                type="button"
                onClick={() => {
                  setBusqueda('')
                  setSelectedIndex(-1)
                  if (ultimaBusqueda !== '' && onBuscar) onBuscar('')
                  inputRef.current?.focus()
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title="Limpiar búsqueda"
              >
                <XMarkIcon className="h-4 w-4" />
              </button>
            )}
          </div>
          {onBuscar && (
            <button
              type="button"
              disabled={loading}
              onClick={() => ejecutarBusqueda(busqueda.trim())}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${busqueda.trim() !== ultimaBusqueda
                  ? 'bg-[#01a59c] hover:bg-[#018f86] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                }`}
              title="Presione Enter o click para buscar en el catálogo"
            >
              {busqueda.trim() !== ultimaBusqueda ? 'Enter ↵' : 'Buscar'}
            </button>
          )}
        </div>
        {ultimaBusqueda && itemsDisponibles.length >= 60 && (
          <p className="px-2 pb-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            Mostrando primeros resultados para «{ultimaBusqueda}». Refina tu búsqueda para mayor precisión.
          </p>
        )}
      </div>
      {/* Cabecera de la tabla */}
      <div className="grid grid-cols-[1fr_90px_70px] bg-[#01473d] text-white px-4 py-3 text-sm border rounded-t-xl font-bold tracking-wider uppercase select-none shrink-0">
        <div>Producto / Presentación</div>
        <div className="text-right">Precio</div>
        <div className="text-right">Stock</div>
      </div>

      {/* Listado de Productos con scroll independiente */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
        {loading ? (
          <div className="p-3">
            <ListSkeleton rows={5} />
          </div>
        ) : itemsDisponibles.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-[14px]">
            {ultimaBusqueda
              ? `No se encontraron productos para «${ultimaBusqueda}».`
              : 'No se encontraron productos disponibles.'}
          </div>
        ) : (
          itemsDisponibles.map((item, index) => {
            const isSelected = itemsDisponibles.length === 1 || index === selectedIndex
            const stock = item.stock
            const stockBadgeCls =
              stock > 5
                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                : stock > 0
                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                  : stock === 0
                    ? 'text-slate-500 dark:text-slate-400 font-semibold'
                    : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 px-1.5 py-0.5 rounded-md  font-bold'

            return (
              <div
                key={item.uniqueId}
                ref={(el) => { rowRefs.current[index] = el }}
                onClick={(e) => handleRowClick(e, item)}
                className={`grid grid-cols-[1fr_90px_70px] items-center px-4 py-2.5 text-sm cursor-pointer transition-colors select-none ${isSelected
                  ? 'dark:bg-teal-950/40 ring-1 ring-[#01a59c]/50'
                  : 'hover:bg-slate-200/80 dark:hover:bg-slate-800/40'
                  }`}
              >
                {/* Nombre de producto con presentación y distintivo de COMBO */}
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  <span className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${item.es_combo ? 'bg-amber-500 text-white shadow-2xs' : 'bg-[#01a59c] text-white'
                    }`}>
                    {item.es_combo ? (
                      <span className="text-[10px] font-black leading-none">C</span>
                    ) : (
                      <ChevronDownIcon className="h-4 w-4" />
                    )}
                  </span>
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    {item.es_combo && (
                      <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded bg-amber-500 text-white shrink-0 shadow-2xs">
                        COMBO
                      </span>
                    )}
                    <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                      {item.nombre_completo}
                    </span>
                  </div>
                </div>

                {/* Precio */}
                <div className="text-right font-bold text-black dark:text-slate-200">
                  <span className="text-sm text-gray-600 mr-0.5">S/</span>
                  {item.precio.toFixed(2)}
                </div>

                {/* Stock disponible (soporta stock negativo) */}
                <div className="text-right">
                  <span className={stockBadgeCls}>{stock}</span>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
