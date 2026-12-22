import api from '../../../utils/api.js'

const kardexTributarioController = {
  getAlmacenes: async () => {
    try {
      const response = await api.get('/almacenes')
      return { success: true, data: response.data?.data || response.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al cargar almacenes',
        data: [],
      }
    }
  },

  getKardexTributario: async (params = {}) => {
    try {
      const response = await api.get('/kardex-tributario', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al consultar Kárdex Tributario',
        data: [],
      }
    }
  },

  getConciliacionTributaria: async (params = {}) => {
    try {
      const response = await api.get('/kardex-tributario/conciliacion', { params })
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al obtener conciliación',
        data: [],
      }
    }
  },

  getPeriodosTributarios: async () => {
    try {
      const response = await api.get('/kardex-tributario/periodos')
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar periodos',
        data: [],
      }
    }
  },

  getExcepcionesTributarias: async () => {
    try {
      const response = await api.get('/kardex-tributario/excepciones')
      return { success: true, data: response.data?.data || [] }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al listar excepciones',
        data: [],
      }
    }
  },

  reprocesarExcepcionTributaria: async (outboxId) => {
    try {
      const response = await api.post(`/kardex-tributario/excepciones/${outboxId}/reprocesar`)
      return { success: true, data: response.data?.data, procesamiento: response.data?.procesamiento }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al reprocesar excepción',
      }
    }
  },

  configurarMetodoTributario: async (payload) => {
    try {
      const response = await api.post('/kardex-tributario/periodos/metodo', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al configurar método de valuación',
      }
    }
  },

  cerrarPeriodoTributario: async (payload) => {
    try {
      const response = await api.post('/kardex-tributario/periodos/cerrar', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al cerrar periodo tributario',
      }
    }
  },

  procesarOutboxTributario: async (payload = { limite: 200 }) => {
    try {
      const response = await api.post('/kardex-tributario/procesar-outbox', payload)
      return { success: true, data: response.data?.data }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al procesar outbox tributario',
      }
    }
  },

  exportarPle131: async (params = {}) => {
    try {
      const response = await api.get('/kardex-tributario/exportar-ple', {
        params,
        responseType: 'blob',
      })
      const disposition = response.headers?.['content-disposition'] || ''
      const match = disposition.match(/filename="?([^"]+)"?/i)
      const fileName =
        match?.[1] ||
        `PLE_13_1_${params.ejercicio_anio || ''}${String(params.periodo_mes || '').padStart(2, '0')}.txt`

      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/plain;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', fileName)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      return { success: true, fileName }
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || error.message || 'Error al exportar PLE 13.1',
      }
    }
  },
}

export default kardexTributarioController
