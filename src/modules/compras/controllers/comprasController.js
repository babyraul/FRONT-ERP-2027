import api from '../../../utils/api.js'

function genIdemKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const comprasController = {
  listar: async (params = {}) => {
    try {
      const response = await api.get('/compras', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar compras',
        data: [],
      }
    }
  },

  obtenerCatalogos: async () => {
    try {
      const response = await api.get('/compras/catalogos')
      return {
        success: true,
        data: response.data?.data || {
          almacenes: [],
          bancos: [],
          detracciones: [],
          movimientos_sin_compra: [],
        },
      }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al cargar catálogos de compras',
        data: { almacenes: [], bancos: [], detracciones: [], movimientos_sin_compra: [] },
      }
    }
  },

  obtenerHomologacionProveedor: async (proveedorId) => {
    if (!proveedorId) return { success: true, data: [] }
    try {
      const response = await api.get(`/compras/homologacion/${proveedorId}`)
      return { success: true, data: response.data?.data || [] }
    } catch {
      return { success: false, data: [] }
    }
  },

  obtenerPorId: async (id) => {
    try {
      const response = await api.get(`/compras/${id}`)
      return { success: true, data: response.data?.data || null }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener detalle de compra',
      }
    }
  },

  crear: async (payload) => {
    try {
      const response = await api.post('/compras', payload, {
        headers: { 'Idempotency-Key': genIdemKey() },
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar la compra',
      }
    }
  },

  parsearPdf: async ({ filename, pdfBase64 }) => {
    try {
      const response = await api.post('/compras/parsear-pdf', { filename, pdfBase64 })
      return { success: true, data: response.data?.data || null }
    } catch (error) {
      return {
        success: false,
        code: error.response?.data?.code,
        message: error.response?.data?.message || error.message || 'Error al analizar el PDF con IA',
      }
    }
  },

  editar: async (id, payload) => {
    try {
      const response = await api.put(`/compras/${id}`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al editar la compra',
      }
    }
  },

  procesar: async (id, payload) => {
    try {
      const response = await api.post(`/compras/${id}/procesar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() },
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al procesar la compra',
      }
    }
  },

  anular: async (id, payload) => {
    try {
      const response = await api.post(`/compras/${id}/anular`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() },
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al anular la compra',
      }
    }
  },

  registrarNotaCredito: async (id, payload) => {
    try {
      const response = await api.post(`/compras/${id}/nota-credito`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() },
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar Nota de Crédito',
      }
    }
  },

  generarRecepcion: async (id, payload) => {
    try {
      const response = await api.post(`/compras/${id}/recepcionar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() },
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al recepcionar en almacén',
      }
    }
  },

  vincularMovimiento: async (id, payload) => {
    try {
      const response = await api.post(`/compras/${id}/vincular-movimiento`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al vincular movimiento de almacén',
      }
    }
  },

  listarSire: async (params = {}) => {
    try {
      const response = await api.get('/compras/sire', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar registros SIRE',
        data: [],
      }
    }
  },

  importarSire: async (payload) => {
    try {
      const response = await api.post('/compras/sire/importar', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al importar SIRE',
      }
    }
  },

  conciliarSire: async (sireId, payload) => {
    try {
      const response = await api.post(`/compras/sire/${sireId}/conciliar`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        code: error.response?.data?.code,
        message: error.response?.data?.message || error.message || 'Error al conciliar registro SIRE',
      }
    }
  },

  listarAuditoria: async (params = {}) => {
    try {
      const response = await api.get('/compras/auditoria', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar auditoría de compras',
        data: [],
      }
    }
  },

  listarAuditoriaCompra: async (id, params = {}) => {
    try {
      const response = await api.get(`/compras/${id}/auditoria`, { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar auditoría',
        data: [],
      }
    }
  },
}

export default comprasController
