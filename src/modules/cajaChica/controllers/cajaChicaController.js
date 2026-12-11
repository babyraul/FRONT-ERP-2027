import api from '../../../utils/api.js'

function genIdemKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const cajaChicaController = {
  listarCajas: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar cajas chicas',
        data: []
      }
    }
  },

  crearCaja: async (payload) => {
    try {
      const response = await api.post('/caja-chica', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al crear caja chica'
      }
    }
  },

  ajustarFondoFijo: async (id, payload) => {
    try {
      const response = await api.put(`/caja-chica/${id}`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al ajustar fondo fijo'
      }
    }
  },

  aperturarSesion: async (cajaId, payload = {}) => {
    try {
      const response = await api.post(`/caja-chica/${cajaId}/sesiones/aperturar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al aperturar sesión'
      }
    }
  },

  listarSesiones: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica/sesiones', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar sesiones',
        data: []
      }
    }
  },

  obtenerDetalleSesion: async (sesionId) => {
    try {
      const response = await api.get(`/caja-chica/sesiones/${sesionId}`)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener detalle de sesión'
      }
    }
  },

  cerrarSesion: async (sesionId, payload) => {
    try {
      const response = await api.post(`/caja-chica/sesiones/${sesionId}/cerrar`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al cerrar sesión'
      }
    }
  },

  listarMovimientos: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica/movimientos', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar movimientos',
        data: []
      }
    }
  },

  registrarEgreso: async (sesionId, payload) => {
    try {
      const response = await api.post(`/caja-chica/sesiones/${sesionId}/egresos`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar gasto'
      }
    }
  },

  registrarIngreso: async (sesionId, payload) => {
    try {
      const response = await api.post(`/caja-chica/sesiones/${sesionId}/ingresos`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar reposición'
      }
    }
  },

  anularMovimiento: async (movimientoId, payload) => {
    try {
      const response = await api.post(`/caja-chica/movimientos/${movimientoId}/anular`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al anular movimiento'
      }
    }
  },

  reporteResumen: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica/reportes/resumen', { params })
      return { success: true, data: response.data?.data || [] }
    } catch {
      return { success: false, data: [] }
    }
  },

  reporteDetallado: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica/reportes/detallado', { params })
      return { success: true, data: response.data?.data || { resumen: {}, movimientos: [] } }
    } catch {
      return { success: false, data: { resumen: {}, movimientos: [] } }
    }
  },

  listarAuditoria: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica/auditoria', { params })
      return { success: true, data: response.data?.data || [] }
    } catch {
      return { success: false, data: [] }
    }
  }
}
