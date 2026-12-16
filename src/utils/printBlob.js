/**
 * Helper de impresión silenciosa/nativa en el navegador para PDFs generados con jsPDF.
 * Depende estrictamente de `doc.autoPrint()` antes de `doc.output('bloburl')`.
 * No llama manualmente a `iframe.contentWindow.print()`.
 *
 * @param {string} blobUrl URL tipo blob: generada por jsPDF (`doc.output('bloburl')`).
 * @param {number} cleanupMs Tiempo en ms antes de remover el iframe y revocar el blobUrl.
 */
export function printBlob(blobUrl, cleanupMs = 60000) {
  if (!blobUrl || typeof document === 'undefined') return null

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.visibility = 'hidden'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.src = blobUrl

  document.body.appendChild(iframe)

  setTimeout(() => {
    try {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe)
      }
    } catch {
      // Ignorar si el nodo ya fue removido
    }
    try {
      if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(blobUrl)
      }
    } catch {
      // Ignorar errores al revocar blobUrl
    }
  }, cleanupMs)

  return iframe
}

export default printBlob
