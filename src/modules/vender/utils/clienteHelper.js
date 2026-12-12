export const isValidUUID = (str) => {
  if (!str || typeof str !== 'string') return false
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)
}

export const esClienteNuevo = (cliente) => {
  if (!cliente || typeof cliente !== 'object') return false
  const doc = String(cliente.numero_documento || '').trim()
  if (!doc || doc === '99999999' || doc === '00000000') return false

  return Boolean(
    cliente.isNuevo ||
    cliente.source === 'externo' ||
    (cliente.id && String(cliente.id).startsWith('temp_')) ||
    !isValidUUID(cliente.id)
  )
}

export const buildClienteNuevoPayload = (cliente) => {
  if (!esClienteNuevo(cliente)) return null

  const numeroDocumento = String(cliente.numero_documento || '').trim()
  const nombreRazonSocial = String(cliente.nombre_razon_social || cliente.razonSocial || '').trim()
  if (!numeroDocumento || !nombreRazonSocial) return null

  return {
    tipo_documento_id: cliente.tipo_documento_id || (numeroDocumento.length === 11 ? '6' : '1'),
    numero_documento: numeroDocumento,
    nombre_razon_social: nombreRazonSocial,
    direccion_1: cliente.direccion_1 || cliente.direccion || '',
    estado_sunat: cliente.estado_sunat || null,
    condicion_sunat: cliente.condicion_sunat || null
  }
}

export const mergeClientePersistido = (clienteActual, responseData) => {
  if (responseData?.cliente && isValidUUID(responseData.cliente.id)) {
    return {
      ...clienteActual,
      ...responseData.cliente,
      isNuevo: false,
      source: 'local'
    }
  }

  if (
    responseData?.cliente_id &&
    isValidUUID(responseData.cliente_id) &&
    !isValidUUID(clienteActual?.id)
  ) {
    return {
      ...clienteActual,
      id: responseData.cliente_id,
      isNuevo: false,
      source: 'local'
    }
  }

  return clienteActual
}
