import api from '../../../utils/api.js'

const reportesController = {
  getVentas: async ({ desde, hasta } = {}) => {
    const { data } = await api.get('/reportes/ventas', { params: { desde, hasta } })
    return data
  },
  getInventario: async () => {
    const { data } = await api.get('/reportes/inventario')
    return data
  },
  getClientes: async () => {
    const { data } = await api.get('/reportes/clientes')
    return data
  },
}

export default reportesController
