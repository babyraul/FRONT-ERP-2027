import api from '../../../utils/api'

function extractError(error, fallback) {
  return error.response?.data?.message || error.message || fallback
}

export const comunicacionesController = {
  // ── Configuración Evolution API (conf_envio_whatsapp) ──
  getConfiguraciones: async () => {
    try {
      const response = await api.get('/notificaciones/configuracion-whatsapp')
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      console.error('Error al obtener configuraciones WhatsApp:', error)
      return { success: false, data: [], message: extractError(error, 'Error al cargar configuraciones WhatsApp') }
    }
  },

  createConfiguracion: async (payload) => {
    try {
      const response = await api.post('/notificaciones/configuracion-whatsapp', payload)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al crear configuración WhatsApp:', error)
      return { success: false, message: extractError(error, 'Error al crear la configuración WhatsApp') }
    }
  },

  updateConfiguracion: async (id, payload) => {
    try {
      const response = await api.put(`/notificaciones/configuracion-whatsapp/${id}`, payload)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al actualizar configuración WhatsApp:', error)
      return { success: false, message: extractError(error, 'Error al actualizar la configuración WhatsApp') }
    }
  },

  deleteConfiguracion: async (id) => {
    try {
      const response = await api.delete(`/notificaciones/configuracion-whatsapp/${id}`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al inactivar configuración WhatsApp:', error)
      return { success: false, message: extractError(error, 'Error al inactivar la configuración WhatsApp') }
    }
  },

  // ── Monitor y Cola de Envíos WhatsApp ──
  getEnvios: async (params = {}) => {
    try {
      const response = await api.get('/notificaciones/envios', { params })
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      console.error('Error al listar envíos WhatsApp:', error)
      return { success: false, data: [], message: extractError(error, 'Error al listar envíos WhatsApp') }
    }
  },

  getResumenEnvios: async (params = {}) => {
    try {
      const response = await api.get('/notificaciones/envios/resumen', { params })
      return {
        success: true,
        data: response.data?.data || {
          PENDIENTE: 0,
          PROCESANDO: 0,
          ENVIADO: 0,
          ENTREGADO: 0,
          LEIDO: 0,
          FALLIDO: 0,
          CANCELADO: 0
        }
      }
    } catch (error) {
      console.error('Error al obtener resumen de envíos WhatsApp:', error)
      return { success: false, data: {}, message: extractError(error, 'Error al obtener resumen de envíos') }
    }
  },

  procesarCola: async (limite = 15) => {
    try {
      const response = await api.post('/notificaciones/envios/procesar-cola', { limite })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al procesar cola WhatsApp:', error)
      return { success: false, message: extractError(error, 'Error al procesar la cola de envíos') }
    }
  },

  sincronizarPendientes: async () => {
    try {
      const response = await api.post('/notificaciones/envios/sincronizar-pendientes')
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al sincronizar estados pendientes:', error)
      return { success: false, message: extractError(error, 'Error al sincronizar estados pendientes') }
    }
  },

  reintentarEnvio: async (id) => {
    try {
      const response = await api.post(`/notificaciones/envios/${id}/reintentar`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al reintentar envío WhatsApp:', error)
      return { success: false, message: extractError(error, 'Error al reintentar el envío') }
    }
  },

  cancelarEnvio: async (id) => {
    try {
      const response = await api.post(`/notificaciones/envios/${id}/cancelar`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al cancelar envío WhatsApp:', error)
      return { success: false, message: extractError(error, 'Error al cancelar el envío') }
    }
  },

  sincronizarEstadoEnvio: async (id) => {
    try {
      const response = await api.post(`/notificaciones/envios/${id}/sincronizar-estado`)
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al sincronizar estado del envío:', error)
      return { success: false, message: extractError(error, 'Error al sincronizar el estado del envío') }
    }
  },

  enviarTexto: async ({ numero, texto, config_id }) => {
    try {
      const response = await api.post('/notificaciones/whatsapp/enviar-texto', {
        numero,
        texto,
        ...(config_id ? { config_id } : {})
      })
      return { success: true, data: response.data?.data || response.data }
    } catch (error) {
      console.error('Error al enviar mensaje de prueba:', error)
      return { success: false, message: extractError(error, 'Error al enviar el mensaje de prueba') }
    }
  }
}
