import api from '../../../utils/api.js'

export const API_BASE_URL = api.defaults.baseURL || import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export const sireController = {
  listar: async ({ periodo, estado = 'TODOS' } = {}) => {
    try {
      const response = await api.get('/compras-sire', {
        params: { periodo, estado },
      })
      const payload = response.data?.data || {}
      return {
        success: true,
        data: Array.isArray(payload.registros) ? payload.registros : [],
        sire_ultimo_sync: payload.sire_ultimo_sync || null,
      }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar compras SIRE',
        data: [],
        sire_ultimo_sync: null,
      }
    }
  },

  sunatDescargar: async ({ periodo }) => {
    try {
      const response = await api.post('/compras-sire/sunat-descargar', { periodo })
      const payload = response.data?.data || {}
      return {
        success: true,
        jobId: payload.jobId,
        estado: payload.estado,
        periodo: payload.periodo,
      }
    } catch (error) {
      return {
        success: false,
        status: error.response?.status,
        message: error.response?.data?.message || error.message || 'Error al iniciar sincronización con SUNAT',
      }
    }
  },

  obtenerSyncJob: async (jobId) => {
    try {
      const response = await api.get(`/compras-sire/sync-jobs/${jobId}`)
      return {
        success: true,
        data: response.data?.data || null,
      }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al consultar estado del job SIRE',
        data: null,
      }
    }
  },

  importar: async ({ periodo, documentos, txt }) => {
    try {
      const response = await api.post('/compras-sire/importar', { periodo, documentos, txt })
      return {
        success: true,
        data: response.data?.data || {},
        message: response.data?.message || 'Importación SIRE completada',
      }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al importar propuesta SIRE',
      }
    }
  },

  descargarArchivos: async ({ id }) => {
    try {
      const response = await api.post('/compras-sire/descargar-archivos', { id })
      const payload = response.data?.data || {}
      return {
        success: true,
        pdfPath: payload.archivo_pdf || null,
        xmlPath: payload.archivo_xml || null,
        descargado: Boolean(payload.descargado),
        data: payload,
      }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al descargar PDF/XML desde SUNAT SOL',
      }
    }
  },

  obtenerArchivoBlob: async ({ id, tipo = 'pdf' }) => {
    try {
      const response = await api.get(`/compras-sire/${id}/archivo`, {
        params: { tipo },
        responseType: 'blob',
      })
      return { success: true, blob: response.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || `No se pudo obtener el archivo ${tipo.toUpperCase()}`,
      }
    }
  },

  obtenerArchivoTexto: async ({ id, tipo = 'xml' }) => {
    try {
      const response = await api.get(`/compras-sire/${id}/archivo`, {
        params: { tipo },
        responseType: 'text',
      })
      return { success: true, text: response.data || '' }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || `No se pudo leer el archivo ${tipo.toUpperCase()}`,
      }
    }
  },
}
