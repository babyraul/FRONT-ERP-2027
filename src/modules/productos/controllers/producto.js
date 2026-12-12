import api from '../../../utils/api'

export const productoController = {
  getAll: async (params = {}) => {
    try {
      const response = await api.get('/productos', { params })
      const list = response.data?.data || response.data || []
      return {
        success: true,
        data: list,
        total: Number(response.data?.total ?? list.length),
        page: Number(response.data?.page ?? 1),
        limit: Number(response.data?.limit ?? list.length),
        totalPages: Number(response.data?.totalPages ?? 1)
      }
    } catch (error) {
      console.error('Error al obtener productos:', error)
      return {
        success: false,
        data: [],
        total: 0,
        error: error.response?.data?.message || 'Error al obtener productos'
      }
    }
  },

  getById: async (id) => {
    try {
      const response = await api.get(`/productos/${id}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error(`Error al obtener producto ${id}:`, error)
      return { success: false, error: error.response?.data?.message || 'Error al obtener producto' }
    }
  },

  create: async (data) => {
    try {
      const response = await api.post('/productos', data)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al crear producto:', error)
      return { success: false, error: error.response?.data?.message || 'Error al crear producto' }
    }
  },

  update: async (id, data) => {
    try {
      const response = await api.put(`/productos/${id}`, data)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error(`Error al actualizar producto ${id}:`, error)
      return { success: false, error: error.response?.data?.message || 'Error al actualizar producto' }
    }
  },

  delete: async (id) => {
    try {
      await api.delete(`/productos/${id}`)
      return { success: true }
    } catch (error) {
      console.error(`Error al eliminar producto ${id}:`, error)
      return { success: false, error: error.response?.data?.message || 'Error al eliminar producto' }
    }
  },

  getKardex: async (id) => {
    try {
      const response = await api.get(`/productos/${id}/kardex`)
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      console.error(`Error al obtener kardex del producto ${id}:`, error)
      return { success: false, data: [], error: error.response?.data?.message || 'Error al obtener kárdex' }
    }
  },

  getPrecios: async (params = {}) => {
    try {
      const response = await api.get('/productos/precios', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      console.error('Error al obtener precios por presentación:', error)
      return { success: false, data: [], error: error.response?.data?.message || 'Error al obtener precios' }
    }
  },

  getCatalogosCargaMasiva: async () => {
    try {
      const response = await api.get('/productos/carga-masiva/catalogos')
      return { success: true, data: response.data?.data || {} }
    } catch (error) {
      console.error('Error al obtener catálogos de carga masiva:', error)
      return {
        success: false,
        data: {},
        error: error.response?.data?.message || 'Error al obtener catálogos de carga masiva'
      }
    }
  },

  validarCargaMasiva: async ({ rows = [], almacen_id = null } = {}) => {
    try {
      const response = await api.post('/productos/carga-masiva/validar', { rows, almacen_id })
      return { success: true, data: response.data?.data || {} }
    } catch (error) {
      console.error('Error al validar carga masiva de productos:', error)
      return {
        success: false,
        error: error.response?.data?.message || 'Error al validar el archivo de productos'
      }
    }
  },

  ejecutarCargaMasiva: async ({ rows = [], almacen_id = null } = {}, idempotencyKey = null) => {
    try {
      const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}
      const response = await api.post('/productos/carga-masiva', { rows, almacen_id }, { headers })
      return {
        success: true,
        message: response.data?.message || 'Carga masiva completada',
        data: response.data?.data || {}
      }
    } catch (error) {
      console.error('Error al ejecutar carga masiva de productos:', error)
      return {
        success: false,
        error: error.response?.data?.message || 'Error al importar productos'
      }
    }
  }
}
