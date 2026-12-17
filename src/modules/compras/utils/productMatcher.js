/**
 * Utilidad de emparejamiento inteligente (Fuzzy Matching) para productos importados por XML.
 * Normaliza signos, abreviaturas y combinaciones como "48X140" / "X48" / "140GR".
 */
export function normalizarTextoProducto(texto = '') {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Separar combinaciones número+x+número o número+unidad: 48x140 -> 48 x 140, 140gr -> 140 gr
    .replace(/(\d+)\s*[x×]\s*(\d+)/gi, '$1 $2')
    .replace(/\b[x×](\d+)\b/gi, '$1')
    .replace(/(\d+)(gr|g|kg|ml|lt|l|oz|un|und|pza)\b/gi, '$1 $2')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extraerTokensProducto(texto = '') {
  const norm = normalizarTextoProducto(texto)
  if (!norm) return []
  return [...new Set(norm.split(' ').filter((t) => t.length >= 2 || /^\d+$/.test(t)))]
}

/**
 * Calcula los candidatos más parecidos de `prodPresOptions` respecto a `descripcionXml`.
 * @returns {Array<{ option: object, score: number }>}
 */
export function buscarSugerenciasProducto(descripcionXml, prodPresOptions = [], limit = 3) {
  const xmlTokens = extraerTokensProducto(descripcionXml)
  if (xmlTokens.length === 0 || prodPresOptions.length === 0) return []

  const xmlNorm = normalizarTextoProducto(descripcionXml)
  const resultados = []

  for (const opt of prodPresOptions) {
    const labelFull = `${opt.producto?.nombre || ''} ${opt.presentacion?.nombre || ''} ${opt.producto?.palabra_clave || ''}`
    const candTokens = extraerTokensProducto(labelFull)
    if (candTokens.length === 0) continue

    let matches = 0
    for (const xt of xmlTokens) {
      if (candTokens.includes(xt)) {
        matches += 1
      } else if (xt.length >= 4 && candTokens.some((ct) => ct.startsWith(xt) || xt.startsWith(ct))) {
        matches += 0.75
      }
    }

    if (matches === 0) continue

    // Coeficiente de Dice ponderado hacia los tokens del XML y longitud del candidato
    const dice = (2 * matches) / (xmlTokens.length + candTokens.length)
    const coverageXml = matches / xmlTokens.length
    const candNorm = normalizarTextoProducto(opt.label || '')
    const bonusExacto = candNorm && (xmlNorm.includes(candNorm) || candNorm.includes(xmlNorm)) ? 0.12 : 0
    const score = Math.min(0.99, dice * 0.55 + coverageXml * 0.45 + bonusExacto)

    if (score >= 0.35) {
      resultados.push({
        option: opt,
        score: Math.round(score * 100),
      })
    }
  }

  return resultados
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}
