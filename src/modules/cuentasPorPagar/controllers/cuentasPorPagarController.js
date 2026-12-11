import api from '../../../utils/api.js'

function genIdemKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const cuentasPorPagarController = {
  listar: async (params = {}) => {
    try {
      const response = await api.get('/cuepagar', { params })
      return { success: true, data: response.data?.data || [], total: response.data?.total || 0 }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener cuentas por pagar',
        data: []
      }
    }
  },

  obtenerPorId: async (id) => {
    try {
      const response = await api.get(`/cuepagar/${id}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener detalle'
      }
    }
  },

  antiguedad: async (params = {}) => {
    try {
      const response = await api.get('/cuepagar/antiguedad', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener antigüedad de saldos',
        data: []
      }
    }
  },

  reporteDetallado: async (params = {}) => {
    try {
      const response = await api.get('/cuepagar/reporte-detallado', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener reporte detallado',
        data: []
      }
    }
  },

  listarBancos: async () => {
    try {
      const response = await api.get('/cuepagar/bancos')
      return { success: true, data: response.data?.data || [] }
    } catch {
      return { success: false, data: [] }
    }
  },

  listarAuditoria: async (id) => {
    try {
      const response = await api.get(`/cuepagar/${id}/auditoria`)
      return { success: true, data: response.data?.data || [] }
    } catch {
      return { success: false, data: [] }
    }
  },

  pagarCuota: async (cuentaId, detalleId, payload) => {
    try {
      const response = await api.post(`/cuepagar/${cuentaId}/cuotas/${detalleId}/pagar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar pago'
      }
    }
  },

  pagoMasivo: async (payload) => {
    try {
      const response = await api.post('/cuepagar/pago-masivo', payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al procesar pago masivo'
      }
    }
  },

  reprogramar: async (cuentaId, payload) => {
    try {
      const response = await api.put(`/cuepagar/${cuentaId}/reprogramar`, payload)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al reprogramar cuotas'
      }
    }
  },

  extornar: async (cuentaId, detalleId, payload) => {
    try {
      const response = await api.post(`/cuepagar/${cuentaId}/cuotas/${detalleId}/extornar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al extornar pago'
      }
    }
  }
}
