import { useState, useRef, useCallback, useEffect } from 'react'
import { proveedorController } from '../modules/proveedores/controllers/proveedor.js'
import { toast } from '../utils/toast.js'

const MIN_SEARCH_CHARS = 3
const DEBOUNCE_MS = 400

export function esProveedorNuevo(proveedor) {
  return (
    Boolean(proveedor?.isNuevo) ||
    proveedor?.source === 'externo' ||
    String(proveedor?.id || '').startsWith('temp_')
  )
}

/**
 * Si el proveedor proviene de consulta externa (SUNAT / temp_*), lo crea en BD local antes de usarlo.
 */
export async function resolverOCrearProveedor(proveedor) {
  if (!proveedor) {
    return { success: false, message: 'Seleccione un proveedor válido.' }
  }

  if (!esProveedorNuevo(proveedor)) {
    return { success: true, id: proveedor.id, proveedor }
  }

  const resProv = await proveedorController.create({
    ruc: proveedor.ruc,
    razon_social: proveedor.razon_social,
    direccion: proveedor.direccion || null,
    ubigeo: proveedor.ubigeo || null,
    es_mercaderia: true,
    activo: true
  })

  if (!resProv.success || !resProv.data?.id) {
    return {
      success: false,
      message: resProv.message || 'No se pudo crear el proveedor.'
    }
  }

  const provCreado = { ...resProv.data, isNuevo: false, source: 'local' }
  return {
    success: true,
    id: resProv.data.id,
    proveedor: provCreado
  }
}

/**
 * Hook global para búsqueda inteligente híbrida de proveedores:
 * 1. RUC (11 dígitos):
 *    - Primero busca en BD Local (coincidencia exacta).
 *    - Si no existe, consulta SUNAT con flag isNuevo: true.
 * 2. Texto >= 3 caracteres (Razón Social o RUC parcial):
 *    - Despliega sugerencias predictivas filtradas desde la BD local.
 * 3. Prevención de condiciones de carrera mediante lastQueryRef.
 * 4. Lazy Registration: los proveedores nuevos quedan marcados con isNuevo=true y temp id.
 */
export function useProveedorSmartSearch({ proveedor, setProveedor }) {
  const [docInput, setDocInput] = useState(proveedor?.ruc || '')
  const [sugerencias, setSugerencias] = useState([])
  const [showSugerencias, setShowSugerencias] = useState(false)
  const [loading, setLoading] = useState(false)
  const [searchStatus, setSearchStatus] = useState('idle') // 'idle' | 'searching' | 'success' | 'not_found' | 'error'

  const debounceRef = useRef(null)
  const lastQueryRef = useRef('')
  const containerRef = useRef(null)
  const isInternalSelectionRef = useRef(false)

  // Sincronizar input cuando proveedor cambia externamente (editar, SIRE, XML)
  useEffect(() => {
    if (isInternalSelectionRef.current) return
    const ruc = proveedor?.ruc || ''
    const rs = proveedor?.razon_social || ''
    const display = ruc && rs ? `${ruc} - ${rs}` : ruc || rs
    setDocInput(display)
    if (proveedor?.id || ruc) {
      setSearchStatus('success')
    } else {
      setSearchStatus('idle')
    }
  }, [proveedor])

  // Click outside para cerrar sugerencias
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowSugerencias(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const seleccionarProveedor = useCallback((provData, options = {}) => {
    isInternalSelectionRef.current = true
    setProveedor(provData)
    const ruc = provData?.ruc || ''
    const rs = provData?.razon_social || ''
    setDocInput(ruc && rs ? `${ruc} - ${rs}` : ruc || rs)
    setSugerencias([])
    setShowSugerencias(false)
    setSearchStatus('success')

    if (!options.silent) {
      toast.success(
        provData.isNuevo ? 'Datos de SUNAT obtenidos' : 'Proveedor seleccionado',
        provData.razon_social || provData.ruc
      )
    }

    setTimeout(() => {
      isInternalSelectionRef.current = false
    }, 300)
  }, [setProveedor])

  const limpiarProveedor = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }
    lastQueryRef.current = ''
    setProveedor(null)
    setDocInput('')
    setSugerencias([])
    setShowSugerencias(false)
    setLoading(false)
    setSearchStatus('idle')
  }, [setProveedor])

  const ejecutarBusqueda = useCallback(async (query) => {
    const normalized = String(query || '').trim()
    const queryLower = normalized.toLowerCase()
    lastQueryRef.current = queryLower

    if (!normalized || normalized.length < MIN_SEARCH_CHARS) {
      setSugerencias([])
      setShowSugerencias(false)
      setLoading(false)
      setSearchStatus('idle')
      return
    }

    setLoading(true)
    setSearchStatus('searching')

    const esRuc = /^\d{11}$/.test(normalized)

    try {
      if (esRuc) {
        // === CASO A: RUC EXACTO (11 dígitos) ===
        // Nivel 1: Buscar en BD Local
        const resLocal = await proveedorController.getAll({ q: normalized, activo: true })
        if (lastQueryRef.current !== queryLower) return

        if (resLocal.success && Array.isArray(resLocal.data) && resLocal.data.length > 0) {
          const matchExacto = resLocal.data.find(
            (p) => String(p.ruc || '').trim() === normalized
          )
          if (matchExacto) {
            seleccionarProveedor({
              ...matchExacto,
              isNuevo: false,
              source: 'local',
            })
            return
          }
        }

        // Nivel 2: Consulta Externa (Fallback SUNAT)
        const resApi = await proveedorController.consultarRuc(normalized)
        if (lastQueryRef.current !== queryLower) return

        if (resApi.success && resApi.data) {
          const d = resApi.data
          const razonSocial =
            d.name ||
            d.razon_social ||
            d.razonSocial ||
            d.nombre_o_razon_social ||
            `PROVEEDOR ${normalized}`

          const proveedorExterno = {
            id: `temp_${normalized}`,
            ruc: d.doc_number || normalized,
            razon_social: razonSocial,
            direccion: d.address || d.direccion_completa || d.direccion || '',
            ubigeo: d.ubigeo || null,
            estado_sunat: d.status || d.estado || null,
            condicion_sunat: d.condition || d.condicion || null,
            source: 'externo',
            isNuevo: true,
          }

          seleccionarProveedor(proveedorExterno)
        } else {
          setSugerencias([])
          setShowSugerencias(false)
          setSearchStatus('not_found')
          toast.error('No encontrado', resApi.message || 'No se obtuvieron datos en SUNAT ni en local.')
        }
      } else {
        // === CASO B: BÚSQUEDA PREDICTIVA POR RAZÓN SOCIAL O RUC PARCIAL ===
        const resLocal = await proveedorController.getAll({ q: normalized, activo: true })
        if (lastQueryRef.current !== queryLower) return

        if (resLocal.success && Array.isArray(resLocal.data)) {
          const filtrados = resLocal.data
            .filter((p) => {
              const rs = String(p.razon_social || '').toLowerCase()
              const ruc = String(p.ruc || '').toLowerCase()
              return rs.includes(queryLower) || ruc.includes(queryLower)
            })
            .slice(0, 8)

          setSugerencias(filtrados)
          setShowSugerencias(filtrados.length > 0)
          setSearchStatus(filtrados.length > 0 ? 'idle' : 'not_found')
        } else {
          setSugerencias([])
          setShowSugerencias(false)
          setSearchStatus('not_found')
        }
      }
    } catch (error) {
      if (lastQueryRef.current !== queryLower) return
      console.error('Error en búsqueda inteligente de proveedor:', error)
      setSugerencias([])
      setShowSugerencias(false)
      setSearchStatus('error')
    } finally {
      if (lastQueryRef.current === queryLower) {
        setLoading(false)
      }
    }
  }, [seleccionarProveedor])

  const handleInputChange = (e) => {
    const val = e.target.value
    setDocInput(val)

    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    const trimmed = val.trim()
    if (!trimmed || trimmed.length < MIN_SEARCH_CHARS) {
      setSugerencias([])
      setShowSugerencias(false)
      setLoading(false)
      setSearchStatus('idle')
      return
    }

    debounceRef.current = setTimeout(() => {
      ejecutarBusqueda(trimmed)
    }, DEBOUNCE_MS)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
      ejecutarBusqueda(docInput)
    }
  }

  return {
    docInput,
    setDocInput,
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
    ejecutarBusqueda,
  }
}
