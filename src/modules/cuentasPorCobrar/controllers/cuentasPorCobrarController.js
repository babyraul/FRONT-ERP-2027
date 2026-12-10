import api from '../../../utils/api.js'

function genIdemKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const cuentasPorCobrarController = {
  listar: async (params = {}) => {
    try {
      const response = await api.get('/cuecobrar', { params })
      return { success: true, data: response.data?.data || [], total: response.data?.total || 0 }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener cuentas por cobrar',
        data: []
      }
    }
  },

  obtenerPorId: async (id) => {
    try {
      const response = await api.get(`/cuecobrar/${id}`)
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
      const response = await api.get('/cuecobrar/antiguedad', { params })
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
      const response = await api.get('/cuecobrar/reporte-detallado', { params })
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
      const response = await api.get('/cuecobrar/bancos')
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return { success: false, data: [] }
    }
  },

  listarAuditoria: async (id) => {
    try {
      const response = await api.get(`/cuecobrar/${id}/auditoria`)
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return { success: false, data: [] }
    }
  },

  cobrarCuota: async (cuentaId, detalleId, payload) => {
    try {
      const response = await api.post(`/cuecobrar/${cuentaId}/cuotas/${detalleId}/cobrar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar cobro'
      }
    }
  },

  cobroMasivo: async (payload) => {
    try {
      const response = await api.post('/cuecobrar/cobro-masivo', payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al procesar cobro masivo'
      }
    }
  },

  reprogramar: async (cuentaId, payload) => {
    try {
      const response = await api.put(`/cuecobrar/${cuentaId}/reprogramar`, payload)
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
      const response = await api.post(`/cuecobrar/${cuentaId}/cuotas/${detalleId}/extornar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al extornar cobro'
      }
    }
  }
}
