import api from '../../../utils/api.js'

export function createIdempotencyKey() {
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

  aperturarSesion: async (cajaId, payload = {}, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/${cajaId}/sesiones/aperturar`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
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

  cerrarSesion: async (sesionId, payload, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/sesiones/${sesionId}/cerrar`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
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

  registrarEgreso: async (sesionId, payload, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/sesiones/${sesionId}/egresos`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar gasto'
      }
    }
  },

  registrarIngreso: async (sesionId, payload, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/sesiones/${sesionId}/ingresos`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar reposición'
      }
    }
  },

  anularMovimiento: async (movimientoId, payload, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/movimientos/${movimientoId}/anular`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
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
  },

  listarCategorias: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica/categorias', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message, data: [] }
    }
  },

  crearCategoria: async (payload) => {
    try {
      const response = await api.post('/caja-chica/categorias', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al crear categoría' }
    }
  },

  actualizarCategoria: async (id, payload) => {
    try {
      const response = await api.put(`/caja-chica/categorias/${id}`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al actualizar categoría' }
    }
  },

  inactivarCategoria: async (id) => {
    try {
      const response = await api.delete(`/caja-chica/categorias/${id}`)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al inactivar categoría' }
    }
  },

  listarVales: async (params = {}) => {
    try {
      const response = await api.get('/caja-chica/vales', { params })
      return { success: true, data: response.data?.data || [] }
    } catch {
      return { success: false, data: [] }
    }
  },

  entregarVale: async (sesionId, payload, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/sesiones/${sesionId}/vales`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al entregar vale' }
    }
  },

  rendirVale: async (valeId, payload, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/vales/${valeId}/rendir`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al rendir vale' }
    }
  },

  anularVale: async (valeId, payload, idempotencyKey) => {
    try {
      const response = await api.post(`/caja-chica/vales/${valeId}/anular`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al anular vale' }
    }
  },

  revisarMovimiento: async (movimientoId, payload, idempotencyKey) => {
    try {
      const response = await api.patch(`/caja-chica/movimientos/${movimientoId}/revision`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() }
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al revisar movimiento' }
    }
  },

  enviarACompras: async (movimientoId, idempotencyKey) => {
    try {
      const response = await api.post(
        `/caja-chica/movimientos/${movimientoId}/enviar-a-compras`,
        {},
        { headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey() } }
      )
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al enviar a Compras' }
    }
  },

  obtenerHojaRendicion: async (sesionId) => {
    try {
      const response = await api.get(`/caja-chica/sesiones/${sesionId}/rendicion`)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'Error al obtener rendición' }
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

  consultarRuc: async (ruc) => {
    try {
      const response = await api.get(`/utils/consulta-documento/ruc/${ruc}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return { success: false, message: error.response?.data?.message || error.message || 'No se pudo consultar RUC' }
    }
  }
}
