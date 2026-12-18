import api from '../../../utils/api'

export const cajaController = {
  getAll: async () => {
    try {
      const response = await api.get('/cajas')
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      console.error('Error al obtener cajas:', error)
      return { success: false, error: error.response?.data?.message || 'Error de conexión' }
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/cajas/${id}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error(`Error al obtener caja ${id}:`, error)
      return { success: false, error: error.response?.data?.message || 'Error de conexión' }
    }
  },

  create: async (data) => {
    try {
      const response = await api.post('/cajas', data)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al crear caja:', error)
      return { success: false, error: error.response?.data?.message || 'Error de conexión' }
    }
  },

  update: async (id, data) => {
    try {
      const response = await api.put(`/cajas/${id}`, data)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error(`Error al actualizar caja ${id}:`, error)
      return { success: false, error: error.response?.data?.message || 'Error de conexión' }
    }
  },

  delete: async (id) => {
    try {
      await api.delete(`/cajas/${id}`)
      return { success: true }
    } catch (error) {
      console.error(`Error al eliminar caja ${id}:`, error)
      return { success: false, error: error.response?.data?.message || 'Error de conexión' }
    }
  },

  cambiarEstadoGrupo: async ({ identificador_caja, branch_id, series_ids, activo }) => {
    try {
      const response = await api.patch('/cajas/grupo/estado', {
        identificador_caja,
        branch_id,
        series_ids,
        activo
      })
      return {
        success: true,
        data: response.data?.data || response.data,
        message: response.data?.message
      }
    } catch (error) {
      console.error('Error al cambiar estado de caja:', error)
      return { success: false, error: error.response?.data?.message || 'Error de conexión' }
    }
  },

  getTiposComprobante: async () => {
    try {
      const response = await api.get('/tipos-comprobante')
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      console.error('Error al obtener tipos de comprobante:', error)
      return { success: false, data: [] }
    }
  },

  getUsuarios: async () => {
    try {
      const response = await api.get('/usuarios')
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      console.error('Error al obtener usuarios:', error)
      return { success: false, data: [] }
    }
  },

  validarSerie: async ({ serie, tipo_comprobante_id, branch_id, exclude_id }) => {
    try {
      const response = await api.get('/cajas/validar-serie', {
        params: { serie, tipo_comprobante_id, branch_id, exclude_id }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al validar serie:', error)
      return { success: false, error: error.response?.data?.message || 'Error de conexión' }
    }
  },

  validarIdentificador: async ({ identificador_caja, branch_id, allow_same_branch = false }) => {
    try {
      const response = await api.get('/cajas/validar-identificador', {
        params: { identificador_caja, branch_id, allow_same_branch }
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al validar identificador de caja:', error)
      return { success: false, error: error.response?.data?.message || 'Error al validar identificador' }
    }
  }
}

