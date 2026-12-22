import api from '../../../utils/api.js'

const dashboardController = {
  getResumen: async () => {
    const { data } = await api.get('/reportes/dashboard')
    return data
  },
}

export default dashboardController
