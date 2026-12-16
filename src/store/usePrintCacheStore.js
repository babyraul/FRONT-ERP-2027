import { create } from 'zustand'
import api from '../utils/api.js'

let inFlightContextPromise = null
let inFlightContextKey = null
const inFlightLogos = new Map()

async function fetchPublicImageAsDataUrl(path) {
  if (typeof window === 'undefined' || !path) return null
  const response = await fetch(path)
  if (!response.ok) {
    throw new Error(`No se pudo cargar imagen local: ${path}`)
  }
  const blob = await response.blob()
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('Error leyendo imagen'))
    reader.readAsDataURL(blob)
  })
  if (!dataUrl || dataUrl.includes('data:text')) {
    throw new Error(`Recurso inválido (HTML/text) en ${path}`)
  }
  return dataUrl
}

/**
 * Store Zustand de caché en memoria para emisión e impresión rápida de comprobantes:
 * - Empresa, sucursal y turno/caja activos por sede (evita consultas HTTP repetidas en cada emisión).
 * - Logos por RUC (local + fallback remoto) y logos estáticos (DataURL / HTMLImageElement).
 * - Clientes frecuentes indexados por documento / ID.
 */
export const usePrintCacheStore = create((set, get) => ({
  contextKey: null,
  empresaInfo: null,
  sucursalInfo: null,
  turnoInfo: null,
  logos: {},
  clientes: {},
  loadedAt: 0,

  ensureContext: async (authUser, { force = false } = {}) => {
    const acceso = authUser?.active_acceso || authUser?.accesos?.[0] || null
    const empresaId = authUser?.empresa_id || acceso?.empresa_id || authUser?.empresa?.id || null
    const branchId = authUser?.branch_id || acceso?.branch_id || authUser?.sucursal?.id || null
    const targetKey = `${empresaId || ''}:${branchId || ''}`
    const state = get()

    if (!force && state.contextKey === targetKey && state.loadedAt > 0 && state.empresaInfo) {
      return {
        empresaInfo: state.empresaInfo,
        sucursalInfo: state.sucursalInfo,
        turnoInfo: state.turnoInfo
      }
    }

    if (!force && inFlightContextPromise && inFlightContextKey === targetKey) {
      return inFlightContextPromise
    }

    inFlightContextKey = targetKey
    inFlightContextPromise = (async () => {
      try {
        const [empRes, sucRes, turnoRes] = await Promise.allSettled([
          empresaId ? api.get(`/empresas/${empresaId}`) : Promise.resolve(null),
          branchId ? api.get(`/sucursales/${branchId}`) : Promise.resolve(null),
          api.get('/cajas/turnos/activo')
        ])

        const empresaInfo =
          empRes.status === 'fulfilled' && empRes.value
            ? empRes.value.data?.data || empRes.value.data || null
            : null

        const sucursalInfo =
          sucRes.status === 'fulfilled' && sucRes.value
            ? sucRes.value.data?.data || sucRes.value.data || null
            : null

        const turnoData =
          turnoRes.status === 'fulfilled' && turnoRes.value
            ? turnoRes.value.data?.data || turnoRes.value.data || null
            : null
        const turnoInfo = turnoData?.turno || turnoData || null

        set({
          contextKey: targetKey,
          empresaInfo,
          sucursalInfo,
          turnoInfo,
          loadedAt: Date.now()
        })

        // Precalentar logos en segundo plano sin bloquear el flujo
        const ruc = empresaInfo?.ruc || sucursalInfo?.ruc || authUser?.empresa_ruc
        if (ruc) {
          get().getLogoByRUC(ruc, 'logo', 'png').catch(() => {})
        }
        get().getStaticLogo('/images/mifacturaperu.png').catch(() => {})

        return { empresaInfo, sucursalInfo, turnoInfo }
      } finally {
        if (inFlightContextKey === targetKey) {
          inFlightContextPromise = null
          inFlightContextKey = null
        }
      }
    })()

    return inFlightContextPromise
  },

  getLogoByRUC: async (ruc, tipoImagen = 'logo', extImg = 'png') => {
    const cleanRuc = String(ruc || '').trim()
    if (!cleanRuc) return null

    const cacheKey = `ruc:${cleanRuc}:${tipoImagen}:${extImg}`
    const cached = get().logos
    if (Object.prototype.hasOwnProperty.call(cached, cacheKey)) {
      return cached[cacheKey]
    }

    if (inFlightLogos.has(cacheKey)) {
      return inFlightLogos.get(cacheKey)
    }

    const promise = (async () => {
      let result = null
      // 1. Intento local (public/logos_empresas/<RUC>.<ext>)
      try {
        result = await fetchPublicImageAsDataUrl(`/logos_empresas/${cleanRuc}.${extImg}`)
      } catch {
        result = null
      }

      // 2. Fallback remoto (servidor de facturación)
      if (!result && typeof Image !== 'undefined') {
        const baseFactUrl =
          import.meta.env.VITE_FACT_BASE_URL || 'https://sunatmfp.mifacturaperu.com'
        const remoteUrl = `${baseFactUrl}/datos/${cleanRuc}/Img/${tipoImagen}_${cleanRuc}.${extImg}`
        result = await new Promise((resolve) => {
          const img = new Image()
          img.crossOrigin = 'anonymous'
          img.onload = () => resolve(img)
          img.onerror = () => resolve(null)
          img.src = remoteUrl
        })
      }

      set((s) => ({
        logos: { ...s.logos, [cacheKey]: result || null }
      }))
      return result || null
    })().finally(() => {
      inFlightLogos.delete(cacheKey)
    })

    inFlightLogos.set(cacheKey, promise)
    return promise
  },

  getStaticLogo: async (path = '/images/mifacturaperu.png') => {
    if (!path) return null
    const cacheKey = `static:${path}`
    const cached = get().logos
    if (Object.prototype.hasOwnProperty.call(cached, cacheKey)) {
      return cached[cacheKey]
    }

    if (inFlightLogos.has(cacheKey)) {
      return inFlightLogos.get(cacheKey)
    }

    const promise = (async () => {
      let result = null
      try {
        result = await fetchPublicImageAsDataUrl(path)
      } catch {
        result = null
      }
      set((s) => ({
        logos: { ...s.logos, [cacheKey]: result || null }
      }))
      return result || null
    })().finally(() => {
      inFlightLogos.delete(cacheKey)
    })

    inFlightLogos.set(cacheKey, promise)
    return promise
  },

  cacheCliente: (cliente) => {
    if (!cliente) return
    const doc = String(cliente.numero_documento || '').trim()
    const id = cliente.id ? String(cliente.id) : ''
    if (!doc && !id) return
    set((s) => {
      const next = { ...s.clientes }
      if (doc) next[`doc:${doc}`] = cliente
      if (id) next[`id:${id}`] = cliente
      return { clientes: next }
    })
  },

  getCliente: (docOrId) => {
    if (!docOrId) return null
    const key = String(docOrId).trim()
    const map = get().clientes
    return map[`doc:${key}`] || map[`id:${key}`] || null
  },

  setTurnoInfo: (turnoInfo) => set({ turnoInfo }),

  invalidateCache: () => {
    inFlightContextPromise = null
    inFlightContextKey = null
    inFlightLogos.clear()
    set({
      contextKey: null,
      empresaInfo: null,
      sucursalInfo: null,
      turnoInfo: null,
      logos: {},
      clientes: {},
      loadedAt: 0
    })
  }
}))

export default usePrintCacheStore
