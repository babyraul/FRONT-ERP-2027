import api from '../../../utils/api'

export const bancoController = {
  getAll: async (params = {}) => {
    try {
      const response = await api.get('/bancos', { params })
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      console.error('Error al obtener bancos:', error)
      return { success: false, message: error.response?.data?.message || error.message }
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/bancos/${id}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al obtener banco:', error)
      return { success: false, message: error.response?.data?.message || error.message }
    }
  },

  create: async (bancoData) => {
    try {
      const response = await api.post('/bancos', bancoData)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al crear banco:', error)
      return { success: false, message: error.response?.data?.message || error.message }
    }
  },

  update: async (id, bancoData) => {
    try {
      const response = await api.put(`/bancos/${id}`, bancoData)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al actualizar banco:', error)
      return { success: false, message: error.response?.data?.message || error.message }
    }
  },

  delete: async (id) => {
    try {
      const response = await api.delete(`/bancos/${id}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al suspender banco:', error)
      return { success: false, message: error.response?.data?.message || error.message }
    }
  }
}
