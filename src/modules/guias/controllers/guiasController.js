import api from '../../../utils/api.js'

function genIdemKey() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const guiasController = {
  listar: async (params = {}) => {
    try {
      const response = await api.get('/guias', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar guías de remisión',
        data: [],
      }
    }
  },

  obtenerCatalogos: async () => {
    try {
      const response = await api.get('/guias/catalogos')
      return {
        success: true,
        data: response.data?.data || {
          sucursal: null,
          almacenes: [],
          motivos_traslado: [],
          series: [],
          vehiculos: [],
          conductores: [],
          transportistas: [],
          ventas_recientes: [],
          clientes: [],
          productos: [],
          lotes: [],
        },
      }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al cargar catálogos de guías',
        data: {
          sucursal: null,
          almacenes: [],
          motivos_traslado: [],
          series: [],
          vehiculos: [],
          conductores: [],
          transportistas: [],
          ventas_recientes: [],
          clientes: [],
          productos: [],
          lotes: [],
        },
      }
    }
  },

  buscarUbigeo: async (q) => {
    try {
      const response = await api.get('/guias/ubigeo', { params: { q } })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al buscar ubigeo',
        data: [],
      }
    }
  },

  obtenerVentaParaGuia: async (ventaId) => {
    try {
      const response = await api.get(`/guias/venta/${ventaId}`)
      return { success: true, data: response.data?.data || null }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al cargar datos de venta',
      }
    }
  },

  obtenerPorId: async (id) => {
    try {
      const response = await api.get(`/guias/${id}`)
      return { success: true, data: response.data?.data || null }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener detalle de guía',
      }
    }
  },

  emitir: async (payload) => {
    try {
      const response = await api.post('/guias', payload, {
        headers: { 'Idempotency-Key': genIdemKey() },
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al emitir la guía de remisión',
      }
    }
  },

  actualizarEstado: async (id, payload) => {
    try {
      const response = await api.put(`/guias/${id}/estado`, payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al actualizar estado SUNAT',
      }
    }
  },

  anular: async (id, payload) => {
    try {
      const response = await api.post(`/guias/${id}/anular`, payload, {
        headers: { 'Idempotency-Key': genIdemKey() },
      })
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al anular la guía de remisión',
      }
    }
  },

  listarAuditoria: async (params = {}) => {
    try {
      const response = await api.get('/guias/auditoria', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar auditoría',
        data: [],
      }
    }
  },

  listarAuditoriaGuia: async (id, params = {}) => {
    try {
      const response = await api.get(`/guias/${id}/auditoria`, { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar auditoría de guía',
        data: [],
      }
    }
  },

  crearConductor: async (payload) => {
    try {
      const response = await api.post('/guias/conductores', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar conductor',
      }
    }
  },

  crearVehiculo: async (payload) => {
    try {
      const response = await api.post('/guias/vehiculos', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar vehículo',
      }
    }
  },

  crearTransportista: async (payload) => {
    try {
      const response = await api.post('/guias/transportistas', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al registrar transportista',
      }
    }
  },

  consultarDocumento: async (tipo, numero) => {
    try {
      const response = await api.get(`/utils/consulta-documento/${tipo}/${numero}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.error || error.response?.data?.message || 'Documento no encontrado',
      }
    }
  },
}

export default guiasController
