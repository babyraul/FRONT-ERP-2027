import api from '../../../utils/api.js'

const extractError = (err, fallback) => ({
  success: false,
  message: err?.response?.data?.message || err?.message || fallback,
  code: err?.response?.data?.code || null
})

export const facturacionController = {
  async getEstadoConfiguracionSunat() {
    try {
      const res = await api.get('/facturacion/estado-configuracion-sunat')
      return res.data
    } catch (err) {
      return extractError(err, 'No se pudo obtener el estado de configuración SUNAT.')
    }
  },

  async getResumenSunat(params = {}) {
    try {
      const res = await api.get('/facturacion/resumen-sunat', { params })
      return res.data
    } catch (err) {
      return extractError(err, 'No se pudo obtener el resumen SUNAT.')
    }
  },

  async dryRunSunat(id) {
    try {
      const res = await api.get(`/facturacion/${id}/dry-run-sunat`)
      return res.data
    } catch (err) {
      return extractError(err, 'No se pudo generar la vista previa del payload SUNAT.')
    }
  },

  async transmitirSunat(id) {
    try {
      const res = await api.post(`/facturacion/${id}/transmitir-sunat`)
      return res.data
    } catch (err) {
      return extractError(err, 'Error al transmitir comprobante a SUNAT/OSE.')
    }
  },

  async enviarPendientesSunat() {
    try {
      const res = await api.post('/facturacion/enviar-pendientes-sunat')
      return res.data
    } catch (err) {
      return extractError(err, 'Error al enviar comprobantes pendientes a SUNAT/OSE.')
    }
  },

  async comunicarBaja(id, motivo) {
    try {
      const res = await api.post(`/facturacion/${id}/comunicar-baja`, { motivo })
      return res.data
    } catch (err) {
      return extractError(err, 'Error al comunicar la baja a SUNAT/OSE.')
    }
  },

  async consultarBaja(id) {
    try {
      const res = await api.post(`/facturacion/${id}/consultar-baja`)
      return res.data
    } catch (err) {
      return extractError(err, 'Error al consultar el ticket de baja en SUNAT/OSE.')
    }
  }
}

export default facturacionController
