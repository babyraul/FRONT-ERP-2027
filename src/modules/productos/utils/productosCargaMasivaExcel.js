import * as XLSX from 'xlsx'

const NULL_LIKE_VALUES = new Set(['null', 'nil', 'none', 'undefined', 'n/a', 'na', '#n/a', '-'])

const TEXT_CODE_COLUMNS = new Set([
  'codigo',
  'codigo_barra',
  'presentacion_cod_barra',
  'codigo_sunat',
  'tipo_tributo',
  'tipo_existencia',
  'unidad_medida',
  'presentacion_unidad',
  'clave_grupo'
])

const NUMERIC_COLUMNS = new Set([
  'precio_costo',
  'precio_venta',
  'precio_mayor',
  'precio_especial',
  'precio_otros',
  'stock_inicial',
  'stock_minimo',
  'multiplica_por'
])

const SCIENTIFIC_NOTATION_RE = /^[+-]?\d+(?:\.\d+)?e[+-]?\d+$/i

function isNullLike(value) {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return true
    return NULL_LIKE_VALUES.has(trimmed.toLowerCase())
  }
  return false
}

function sanitizeCellValue(value) {
  if (isNullLike(value)) return ''
  return typeof value === 'string' ? value.trim() : value
}

function normalizarNumeroRegional(value) {
  if (isNullLike(value)) return ''
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : ''
  }
  const raw = String(value)
    .trim()
    .replace(/^(?:S\/\.?|PEN|USD|\$)\s*/i, '')
    .replace(/\s+/g, '')

  if (!raw || NULL_LIKE_VALUES.has(raw.toLowerCase())) return ''

  let normalized = raw
  const lastComma = normalized.lastIndexOf(',')
  const lastDot = normalized.lastIndexOf('.')

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // Formato 1.250,50 -> 1250.50
      normalized = normalized.replace(/\./g, '').replace(',', '.')
    } else {
      // Formato 1,250.50 -> 1250.50
      normalized = normalized.replace(/,/g, '')
    }
  } else if (lastComma !== -1) {
    const commaCount = (normalized.match(/,/g) || []).length
    if (commaCount === 1) {
      normalized = normalized.replace(',', '.')
    } else {
      normalized = normalized.replace(/,/g, '')
    }
  }

  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : raw
}

const COLUMN_ALIASES = {
  codigo: 'codigo',
  cod: 'codigo',
  nombre: 'nombre',
  producto: 'nombre',
  nombre_comercial: 'nombre',
  codigo_barra: 'codigo_barra',
  cod_barra: 'codigo_barra',
  codigo_barras: 'codigo_barra',
  sku: 'codigo_barra',
  unidad_medida: 'unidad_medida',
  unidad: 'unidad_medida',
  um: 'unidad_medida',
  categoria: 'categoria',
  subcategoria: 'subcategoria',
  sub_categoria: 'subcategoria',
  precio_costo: 'precio_costo',
  costo: 'precio_costo',
  precio_venta: 'precio_venta',
  venta: 'precio_venta',
  precio_mayor: 'precio_mayor',
  precio_x_mayor: 'precio_mayor',
  precio_especial: 'precio_especial',
  precio_otros: 'precio_otros',
  stock_inicial: 'stock_inicial',
  stock: 'stock_inicial',
  stock_minimo: 'stock_minimo',
  tipo_tributo: 'tipo_tributo',
  afectacion_igv: 'tipo_tributo',
  igv: 'tipo_tributo',
  tipo_existencia: 'tipo_existencia',
  descripcion: 'descripcion',
  palabra_clave: 'palabra_clave',
  palabras_clave: 'palabra_clave',
  codigo_sunat: 'codigo_sunat',
  es_facturable: 'es_facturable',
  facturable: 'es_facturable',
  es_vendible: 'es_vendible',
  vendible: 'es_vendible',
  es_insumo: 'es_insumo',
  insumo: 'es_insumo',
  es_producido: 'es_producido',
  producido: 'es_producido',
  es_combo: 'es_combo',
  maneja_lotes: 'maneja_lotes',
  maneja_series: 'maneja_series',
  clave_grupo: 'clave_grupo',
  grupo: 'clave_grupo',
  presentacion_nombre: 'presentacion_nombre',
  presentacion: 'presentacion_nombre',
  presentacion_unidad: 'presentacion_unidad',
  multiplica_por: 'multiplica_por',
  factor: 'multiplica_por',
  presentacion_cod_barra: 'presentacion_cod_barra'
}

export const PLANTILLA_COLUMNAS = [
  'nombre',
  'codigo_barra',
  'unidad_medida',
  'categoria',
  'subcategoria',
  'precio_costo',
  'precio_venta',
  'precio_mayor',
  'precio_especial',
  'stock_inicial',
  'stock_minimo',
  'tipo_tributo',
  'tipo_existencia',
  'descripcion',
  'palabra_clave',
  'codigo_sunat',
  'es_facturable',
  'es_vendible',
  'es_insumo',
  'es_producido',
  'maneja_lotes',
  'clave_grupo',
  'presentacion_nombre',
  'presentacion_unidad',
  'multiplica_por',
  'presentacion_cod_barra'
]

function normalizeHeaderKey(rawHeader) {
  const norm = String(rawHeader ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return COLUMN_ALIASES[norm] || norm
}

function buildColWidths(rows) {
  if (!rows.length) return []
  return Object.keys(rows[0]).map((key) => ({
    wch: Math.min(
      48,
      Math.max(key.length, ...rows.map((r) => String(r[key] ?? '').length)) + 3
    )
  }))
}

function aplicarFormatoTextoColumnas(ws, headers, textColSet, rowCount, preformatRows = rowCount) {
  if (!ws || !ws['!ref']) return
  const range = XLSX.utils.decode_range(ws['!ref'])
  const maxRow = Math.max(rowCount, preformatRows)
  range.e.r = Math.max(range.e.r, maxRow)
  ws['!ref'] = XLSX.utils.encode_range(range)

  headers.forEach((header, colIdx) => {
    if (!textColSet.has(header)) return
    for (let r = 1; r <= maxRow; r++) {
      const addr = XLSX.utils.encode_cell({ r, c: colIdx })
      const existing = ws[addr]
      if (existing) {
        ws[addr] = {
          t: 's',
          v: existing.v === undefined || existing.v === null ? '' : String(existing.v),
          z: '@'
        }
      } else if (r <= preformatRows) {
        ws[addr] = { t: 's', v: '', z: '@' }
      }
    }
  })
}

function extraerValorCeldaTexto(rawVal, formattedVal) {
  if (
    typeof formattedVal === 'string' &&
    SCIENTIFIC_NOTATION_RE.test(formattedVal.trim()) &&
    typeof rawVal === 'number' &&
    Number.isFinite(rawVal)
  ) {
    const plain = Number.isSafeInteger(rawVal)
      ? String(rawVal)
      : rawVal.toLocaleString('fullwide', { useGrouping: false })
    return sanitizeCellValue(plain)
  }
  const chosen = formattedVal !== '' && formattedVal !== undefined ? formattedVal : rawVal
  return sanitizeCellValue(chosen)
}

/**
 * Genera y descarga la plantilla oficial de Carga Masiva de Productos (.xlsx)
 * con 2 hojas: Productos (sin columna codigo) y Catalogos_Referencia.
 */
export function descargarPlantillaProductos(catalogos = {}) {
  const categorias = catalogos.categorias || []
  const subcategorias = catalogos.subcategorias || []
  const unidades = catalogos.unidades || []
  const existencias = catalogos.tipos_existencia || []
  const afectaciones = catalogos.tipos_afectacion || []

  const catEjemplo = categorias[0]?.nombre || ''
  const subcatEjemplo = catEjemplo
    ? subcategorias.find((sc) => String(sc.idcategoria) === String(categorias[0]?.id))?.nombre || ''
    : ''

  const filasEjemplo = [
    {
      nombre: 'ARROZ EXTRA COSTEÑO 1KG',
      codigo_barra: '7750001000011',
      unidad_medida: 'NIU',
      categoria: catEjemplo,
      subcategoria: subcatEjemplo,
      precio_costo: 4.2,
      precio_venta: 5.5,
      precio_mayor: 5.1,
      precio_especial: 4.9,
      stock_inicial: 24,
      stock_minimo: 5,
      tipo_tributo: '10',
      tipo_existencia: '01',
      descripcion: 'Ejemplo con stock inicial opcional y presentación única',
      palabra_clave: 'arroz, abarrotes',
      codigo_sunat: '',
      es_facturable: 'SI',
      es_vendible: 'SI',
      es_insumo: 'NO',
      es_producido: 'NO',
      maneja_lotes: 'NO',
      clave_grupo: '',
      presentacion_nombre: 'PRINCIPAL',
      presentacion_unidad: 'NIU',
      multiplica_por: 1,
      presentacion_cod_barra: ''
    },
    {
      nombre: 'AGUA MINERAL 625ML',
      codigo_barra: '7750002000022',
      unidad_medida: 'NIU',
      categoria: catEjemplo,
      subcategoria: subcatEjemplo,
      precio_costo: 1.0,
      precio_venta: 2.0,
      precio_mayor: 1.8,
      precio_especial: '',
      stock_inicial: '',
      stock_minimo: 10,
      tipo_tributo: '10',
      tipo_existencia: '01',
      descripcion: 'Ejemplo sin stock inicial (dejar vacío o 0 para no mover kárdex)',
      palabra_clave: 'agua, bebida',
      codigo_sunat: '',
      es_facturable: 'SI',
      es_vendible: 'SI',
      es_insumo: 'NO',
      es_producido: 'NO',
      maneja_lotes: 'NO',
      clave_grupo: 'AGUA625',
      presentacion_nombre: 'PRINCIPAL',
      presentacion_unidad: 'NIU',
      multiplica_por: 1,
      presentacion_cod_barra: ''
    },
    {
      nombre: 'AGUA MINERAL 625ML',
      codigo_barra: '',
      unidad_medida: 'NIU',
      categoria: catEjemplo,
      subcategoria: subcatEjemplo,
      precio_costo: 12.0,
      precio_venta: 21.0,
      precio_mayor: 19.5,
      precio_especial: '',
      stock_inicial: '',
      stock_minimo: '',
      tipo_tributo: '10',
      tipo_existencia: '01',
      descripcion: '',
      palabra_clave: '',
      codigo_sunat: '',
      es_facturable: '',
      es_vendible: '',
      es_insumo: '',
      es_producido: '',
      maneja_lotes: '',
      clave_grupo: 'AGUA625',
      presentacion_nombre: 'PAQUETE X 12',
      presentacion_unidad: 'BX',
      multiplica_por: 12,
      presentacion_cod_barra: '7750002000099'
    }
  ]

  const wsProductos = XLSX.utils.json_to_sheet(filasEjemplo, { header: PLANTILLA_COLUMNAS })
  wsProductos['!cols'] = buildColWidths(filasEjemplo)
  aplicarFormatoTextoColumnas(wsProductos, PLANTILLA_COLUMNAS, TEXT_CODE_COLUMNS, filasEjemplo.length, 100)

  // Hoja de catálogos de referencia reales de la empresa
  const catNameById = new Map(categorias.map((c) => [String(c.id), c.nombre]))
  const maxRows = Math.max(
    unidades.length,
    categorias.length,
    subcategorias.length,
    afectaciones.length,
    existencias.length,
    6
  )

  const reglas = [
    '1. El código del producto (P0000001) siempre se autogenera; NO agregue columna codigo.',
    '2. stock_inicial es opcional: si queda vacío, NULL o 0 no genera movimiento de stock/kárdex.',
    '3. Categoría y Subcategoría deben coincidir exactamente con las registradas en el sistema (vacío o NULL = sin asignar).',
    '4. El precio_venta es obligatorio (> 0) y debe ser mayor a precio_costo.',
    '5. Use clave_grupo igual en varias filas solo si desea agrupar múltiples presentaciones.',
    '6. Las filas rechazadas se reportan en el log para corregirlas sin perder las válidas.'
  ]

  const refRows = []
  for (let i = 0; i < maxRows; i++) {
    const u = unidades[i]
    const c = categorias[i]
    const sc = subcategorias[i]
    const af = afectaciones[i]
    const ex = existencias[i]
    refRows.push({
      Reglas_Importantes: reglas[i] || '',
      Unidad_Codigo: u?.codigo || '',
      Unidad_Descripcion: u?.descripcion || '',
      Categoria_Valida: c?.nombre || '',
      Subcategoria_Valida: sc ? `${sc.nombre} (Cat: ${catNameById.get(String(sc.idcategoria)) || '-'})` : '',
      Tipo_Tributo_Codigo: af ? String(af.codigo) : '',
      Tipo_Tributo_Desc: af?.descripcion || '',
      Tipo_Existencia_Codigo: ex?.codigo || ex?.id || '',
      Tipo_Existencia_Desc: ex?.descripcion || ''
    })
  }

  const wsRef = XLSX.utils.json_to_sheet(refRows)
  wsRef['!cols'] = buildColWidths(refRows)

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, wsProductos, 'Productos')
  XLSX.utils.book_append_sheet(wb, wsRef, 'Catalogos_Referencia')
  XLSX.writeFile(wb, 'plantilla_carga_masiva_productos.xlsx')
}

/**
 * Lee un archivo .xlsx / .xls / .csv y retorna filas normalizadas con su número de fila Excel.
 */
export async function parsearArchivoProductos(file) {
  const buffer = await file.arrayBuffer()
  const isCsv = String(file?.name || '').trim().toLowerCase().endsWith('.csv')
  let workbook

  if (isCsv) {
    let text
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
    } catch {
      text = new TextDecoder('windows-1252').decode(buffer)
    }
    const firstLine = (text.split(/\r?\n/)[0] || '')
    const usesSemicolon = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length
    workbook = XLSX.read(text, { type: 'string', FS: usesSemicolon ? ';' : ',' })
  } else {
    workbook = XLSX.read(buffer, { type: 'array' })
  }

  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error('El archivo no contiene hojas de cálculo.')
  }

  const sheet = workbook.Sheets[firstSheetName]
  const rawMatrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true })
  const formattedMatrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false })
  if (!rawMatrix || rawMatrix.length < 2) {
    throw new Error('El archivo debe contener la fila de encabezados y al menos una fila de datos.')
  }

  const headers = rawMatrix[0].map(normalizeHeaderKey)
  if (!headers.includes('nombre')) {
    throw new Error('La plantilla no incluye la columna obligatoria "nombre". Descargue la plantilla oficial.')
  }

  const rows = []
  for (let i = 1; i < rawMatrix.length; i++) {
    const rowArr = rawMatrix[i] || []
    const formattedArr = formattedMatrix[i] || []
    const obj = { fila: i + 1 }
    let hasAnyContent = false

    headers.forEach((key, colIdx) => {
      let val
      if (key && TEXT_CODE_COLUMNS.has(key)) {
        val = extraerValorCeldaTexto(rowArr[colIdx], formattedArr[colIdx])
      } else if (key && NUMERIC_COLUMNS.has(key)) {
        val = normalizarNumeroRegional(rowArr[colIdx])
      } else {
        val = sanitizeCellValue(rowArr[colIdx])
      }
      if (val !== '') {
        hasAnyContent = true
      }
      if (key) {
        obj[key] = val
      }
    })

    if (!hasAnyContent) continue
    rows.push(obj)
  }

  if (rows.length === 0) {
    throw new Error('No se encontraron filas con datos en la hoja principal.')
  }

  return rows
}

/**
 * Exporta a Excel únicamente las filas rechazadas junto a sus motivos para facilitar corrección.
 */
export function exportarRechazadosExcel(rechazados = []) {
  if (!rechazados.length) return
  const data = rechazados.map((item) => {
    const raw = item.raw || {}
    return {
      Fila_Original: item.fila,
      Nombre: raw.nombre ?? item.nombre ?? '',
      Codigo_Barra: raw.codigo_barra ?? item.codigo_barra ?? '',
      Unidad_Medida: raw.unidad_medida ?? item.unidad_medida_id ?? 'NIU',
      Categoria: raw.categoria ?? item.categoria_nombre ?? '',
      Subcategoria: raw.subcategoria ?? item.subcategoria_nombre ?? '',
      Precio_Costo: raw.precio_costo ?? item.precio_costo ?? 0,
      Precio_Venta: raw.precio_venta ?? item.precio_venta ?? 0,
      Stock_Inicial: raw.stock_inicial ?? item.stock_inicial ?? '',
      Motivos_Rechazo: (item.errores || []).join(' | ')
    }
  })

  const ws = XLSX.utils.json_to_sheet(data)
  ws['!cols'] = buildColWidths(data)
  aplicarFormatoTextoColumnas(ws, Object.keys(data[0]), new Set(['Codigo_Barra']), data.length)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Rechazados')
  XLSX.writeFile(wb, 'productos_rechazados_carga_masiva.xlsx')
}

/**
 * Genera texto plano legible del log de validación o resultado para copiar al portapapeles.
 */
export function formatearLogTexto(datos = {}, tipo = 'resultado') {
  const resumen = datos.resumen || {}
  const creados = datos.creados || []
  const rechazados = datos.rechazados || []
  const lines = []

  lines.push(
    tipo === 'validacion'
      ? '=== LOG DE VALIDACIÓN — CARGA MASIVA DE PRODUCTOS ==='
      : '=== LOG DE RESULTADO — CARGA MASIVA DE PRODUCTOS ==='
  )

  if (datos.fecha_proceso) {
    lines.push(`Fecha: ${new Date(datos.fecha_proceso).toLocaleString('es-PE')}`)
  }
  if (datos.almacen_nombre) {
    lines.push(`Almacén stock inicial: ${datos.almacen_nombre}`)
  }

  if (tipo === 'validacion') {
    lines.push(
      `Total productos: ${resumen.total_productos ?? 0} | Válidos: ${resumen.validos ?? 0} | Rechazados: ${resumen.rechazados ?? 0} | Con stock inicial: ${resumen.con_stock_inicial ?? 0}`
    )
  } else {
    lines.push(
      `Total productos: ${resumen.total_productos ?? 0} | Creados: ${resumen.creados ?? creados.length} | Rechazados: ${resumen.rechazados ?? rechazados.length} | Con stock inicial: ${resumen.con_stock_inicial ?? 0}`
    )
  }

  if (rechazados.length > 0) {
    lines.push('')
    lines.push(`--- PRODUCTOS RECHAZADOS (${rechazados.length}) ---`)
    rechazados.forEach((item) => {
      lines.push(`[Fila ${item.fila}] ${item.nombre || '(Sin nombre)'}`)
      ;(item.errores || []).forEach((err) => {
        lines.push(`  • ${err}`)
      })
    })
  }

  if (creados.length > 0) {
    lines.push('')
    lines.push(`--- PRODUCTOS CREADOS (${creados.length}) ---`)
    creados.forEach((item) => {
      const stockInfo = item.stock_inicial > 0 ? ` | Stock inicial: ${item.stock_inicial} ${item.unidad_medida_id || 'NIU'}` : ''
      lines.push(`[${item.codigo}] ${item.nombre} (Fila ${item.fila}, S/ ${Number(item.precio_venta || 0).toFixed(2)}${stockInfo})`)
    })
  }

  return lines.join('\n')
}
