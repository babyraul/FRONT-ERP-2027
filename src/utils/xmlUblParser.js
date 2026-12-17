/**
 * Parser nativo XML UBL 2.1 SUNAT (Invoice / CreditNote) usando DOMParser.
 * No requiere librerías externas e ignora prefijos de namespace (cbc, cac, etc.).
 */

function firstChildText(parent, localNames) {
  if (!parent) return ''
  const names = Array.isArray(localNames) ? localNames : [localNames]
  for (const name of names) {
    const nodes = parent.getElementsByTagNameNS('*', name)
    if (nodes && nodes.length > 0) {
      const txt = (nodes[0].textContent || '').trim()
      if (txt) return txt
    }
  }
  return ''
}

function firstDirectChild(parent, localName) {
  if (!parent || !parent.children) return null
  for (let i = 0; i < parent.children.length; i += 1) {
    if (parent.children[i].localName === localName) {
      return parent.children[i]
    }
  }
  return null
}

function directChildren(parent, localName) {
  if (!parent || !parent.children) return []
  const list = []
  for (let i = 0; i < parent.children.length; i += 1) {
    if (parent.children[i].localName === localName) {
      list.push(parent.children[i])
    }
  }
  return list
}

export function parseSunatXmlUbl(xmlText) {
  if (!xmlText || typeof xmlText !== 'string') {
    throw new Error('Contenido XML vacío o inválido.')
  }

  // Sanitizar problemas comunes de XML emitidos por proveedores SUNAT
  const sanitizedXml = xmlText
    .replace(/^\uFEFF/, '')
    .trimStart()
    .replace(/\bxmlns:schemaLocation=/g, 'xsi:schemaLocation=')
    .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;')

  const parser = new DOMParser()
  const doc = parser.parseFromString(sanitizedXml, 'application/xml')
  const parserError = doc.getElementsByTagName('parsererror')
  if (parserError && parserError.length > 0) {
    const rawMsg = (parserError[0].textContent || '').replace(/\s+/g, ' ').trim()
    const detail = rawMsg
      .replace(/^This page contains the following errors:\s*/i, '')
      .replace(/\s*Below is a rendering of the page up to the first error\.?$/i, '')
      .slice(0, 220)
    throw new Error(
      detail
        ? `XML inválido: ${detail}`
        : 'El archivo seleccionado no es un XML válido.'
    )
  }

  const root = doc.documentElement
  if (!root) throw new Error('Documento XML sin nodo raíz.')

  const rootName = root.localName
  const isCreditNote = rootName === 'CreditNote'
  const rawId = firstChildText(root, 'ID')
  const idParts = rawId.includes('-') ? rawId.split('-') : [rawId.slice(0, 4), rawId.slice(4)]
  const serie = (idParts[0] || '').trim().toUpperCase()
  const correlativo = (idParts.slice(1).join('-') || '').trim()

  const tipoDocXml =
    firstChildText(root, isCreditNote ? 'CreditNoteTypeCode' : 'InvoiceTypeCode') ||
    (isCreditNote ? '07' : serie.startsWith('B') ? '03' : '01')

  const fechaEmision = firstChildText(root, 'IssueDate')
  const fechaVencimiento = firstChildText(root, 'DueDate') || fechaEmision
  const idMoneda = (firstChildText(root, 'DocumentCurrencyCode') || 'PEN').toUpperCase()

  const supplierParty =
    firstDirectChild(root, 'AccountingSupplierParty') ||
    root.getElementsByTagNameNS('*', 'AccountingSupplierParty')[0]
  const proveedorRuc = firstChildText(supplierParty, ['ID', 'CompanyID'])
  const proveedorRazonSocial = firstChildText(supplierParty, ['RegistrationName', 'Name'])

  const monetaryTotal =
    firstDirectChild(root, 'LegalMonetaryTotal') ||
    root.getElementsByTagNameNS('*', 'LegalMonetaryTotal')[0]
  const payableStr = firstChildText(monetaryTotal, ['PayableAmount', 'TaxInclusiveAmount'])
  const subtotalStr = firstChildText(monetaryTotal, ['TaxExclusiveAmount', 'LineExtensionAmount'])
  const taxTotalNode =
    firstDirectChild(root, 'TaxTotal') ||
    root.getElementsByTagNameNS('*', 'TaxTotal')[0]
  const igvStr = firstChildText(taxTotalNode, 'TaxAmount')
  const totalDeclarado = payableStr ? Number(payableStr) : null
  const subtotalDeclarado = subtotalStr !== '' && Number.isFinite(Number(subtotalStr)) ? Number(subtotalStr) : null
  const igvDeclarado = igvStr !== '' && Number.isFinite(Number(igvStr)) ? Number(igvStr) : null

  const lineTag = isCreditNote ? 'CreditNoteLine' : 'InvoiceLine'
  const qtyTag = isCreditNote ? 'CreditedQuantity' : 'InvoicedQuantity'
  const lineNodes = directChildren(root, lineTag)
  const fallbackLineNodes = lineNodes.length > 0 ? lineNodes : Array.from(root.getElementsByTagNameNS('*', lineTag))

  const items = fallbackLineNodes.map((line) => {
    const cantidad = Number(firstChildText(line, qtyTag) || 1)
    const freeIndicator = firstChildText(line, 'FreeOfChargeIndicator').toLowerCase() === 'true'

    const pricingRef = firstDirectChild(line, 'PricingReference')
    const altPrices = pricingRef ? pricingRef.getElementsByTagNameNS('*', 'AlternativeConditionPrice') : []
    let precioUnitario = 0
    for (let i = 0; i < altPrices.length; i += 1) {
      const code = firstChildText(altPrices[i], 'PriceTypeCode')
      const amt = Number(firstChildText(altPrices[i], 'PriceAmount') || 0)
      if (code === '01' || (!precioUnitario && amt >= 0)) {
        precioUnitario = amt
        if (code === '01') break
      }
    }
    if (!precioUnitario && !freeIndicator) {
      const priceNode = firstDirectChild(line, 'Price')
      const basePrice = Number(firstChildText(priceNode, 'PriceAmount') || 0)
      const extAmt = Number(firstChildText(line, 'LineExtensionAmount') || 0)
      precioUnitario = basePrice > 0 ? basePrice * 1.18 : cantidad > 0 ? (extAmt * 1.18) / cantidad : 0
    }

    const taxSub = line.getElementsByTagNameNS('*', 'TaxSubtotal')[0]
    const afectacion = firstChildText(taxSub, 'TaxExemptionReasonCode') || (freeIndicator ? '11' : '10')
    const itemNode = firstDirectChild(line, 'Item')
    const descripcion = firstChildText(itemNode, 'Description')
    const sellersId = itemNode ? itemNode.getElementsByTagNameNS('*', 'SellersItemIdentification')[0] : null
    const skuProveedor = firstChildText(sellersId, 'ID')

    return {
      cantidad: cantidad > 0 ? cantidad : 1,
      precio_unitario: freeIndicator ? 0 : Number(Number(precioUnitario).toFixed(2)),
      es_bonificacion: freeIndicator || ['11', '12', '13', '14', '15', '16', '21', '31'].includes(afectacion),
      tipo_afectacion_igv_id: afectacion,
      descripcion_proveedor: descripcion,
      codigo_sku_proveedor: skuProveedor,
    }
  })

  return {
    tipo_comprobante_id: String(tipoDocXml).padStart(2, '0'),
    serie,
    correlativo,
    fecha_emision: fechaEmision,
    fecha_vencimiento: fechaVencimiento,
    id_moneda: idMoneda,
    proveedor_ruc: proveedorRuc,
    proveedor_razon_social: proveedorRazonSocial,
    subtotal_declarado: subtotalDeclarado,
    igv_declarado: igvDeclarado,
    total_declarado: Number.isFinite(totalDeclarado) ? totalDeclarado : null,
    items,
  }
}
