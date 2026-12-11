import api from '../../../utils/api.js'

function withIdempotencyHeaders() {
  const key = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return { headers: { 'Idempotency-Key': key } }
}

/**
 * Controlador de peticiones HTTP para el Módulo de Movimiento de Almacén
 * Consume los endpoints protegidos bajo /api/movalmacen
 */
export const movalmacenController = {
  getAll: async (params = {}) => {
    try {
      const response = await api.get('/movalmacen', { params })
      return {
        success: true,
        items: response.data?.items || [],
        resumen: response.data?.resumen || {
          total_con_comprobante: 0,
          total_sin_comprobante: 0
        }
      }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar movimientos',
        items: [],
        resumen: { total_con_comprobante: 0, total_sin_comprobante: 0 }
      }
    }
  },

  getCatalogos: async () => {
    try {
      const response = await api.get('/movalmacen/catalogos')
      return { success: true, data: response.data?.data || {} }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener catálogos',
        data: {}
      }
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/movalmacen/${id}`)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener movimiento'
      }
    }
  },

  createCabecera: async (payload) => {
    try {
      const response = await api.post('/movalmacen', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar cabecera'
      }
    }
  },

  createDesdeCompra: async (compraId) => {
    try {
      const response = await api.post(`/movalmacen/desde-compra/${compraId}`)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al generar movimiento desde compra'
      }
    }
  },

  updateCabecera: async (id, payload) => {
    try {
      const response = await api.patch(`/movalmacen/${id}`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al actualizar cabecera'
      }
    }
  },

  anular: async (id) => {
    try {
      const response = await api.delete(`/movalmacen/${id}`)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al anular movimiento'
      }
    }
  },

  addDetalle: async (movimientoId, payload) => {
    try {
      const response = await api.post(`/movalmacen/${movimientoId}/detalles`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al agregar ítem'
      }
    }
  },

  bulkUpdateDetalles: async (movimientoId, items) => {
    try {
      const response = await api.put(`/movalmacen/${movimientoId}/detalles/bulk`, { items })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al guardar detalles'
      }
    }
  },

  deleteDetalle: async (movimientoId, detId) => {
    try {
      const response = await api.delete(`/movalmacen/${movimientoId}/detalles/${detId}`)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al inactivar ítem'
      }
    }
  },

  procesar: async (movimientoId, payload) => {
    try {
      const response = await api.post(`/movalmacen/${movimientoId}/procesar`, payload, withIdempotencyHeaders())
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al procesar movimiento'
      }
    }
  },

  despachar: async (movimientoId) => {
    try {
      const response = await api.post(`/movalmacen/${movimientoId}/despachar`, {}, withIdempotencyHeaders())
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al despachar transferencia'
      }
    }
  },

  recepcionar: async (movimientoId, payload) => {
    try {
      const response = await api.post(`/movalmacen/${movimientoId}/recepcionar`, payload, withIdempotencyHeaders())
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al recepcionar transferencia'
      }
    }
  },

  revertirTransito: async (movimientoId, payload) => {
    try {
      const response = await api.post(`/movalmacen/${movimientoId}/revertir-transito`, payload, withIdempotencyHeaders())
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al revertir transferencia en tránsito'
      }
    }
  },

  getAuditoria: async (movimientoId) => {
    try {
      const response = await api.get(`/movalmacen/${movimientoId}/auditoria`)
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener auditoría',
        data: []
      }
    }
  }
}
