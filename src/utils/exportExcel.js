import * as XLSX from 'xlsx'

/**
 * Exporta un array de objetos a un archivo .xlsx
 * @param {Object[]} data - Array de filas
 * @param {string} filename - Nombre del archivo (sin extensión)
 * @param {string} sheetName - Nombre de la hoja
 */
export function exportToExcel(data, filename = 'exportacion', sheetName = 'Datos') {
  const worksheet = XLSX.utils.json_to_sheet(data)
  const workbook  = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName)

  // Auto-ancho de columnas
  const colWidths = Object.keys(data[0] ?? {}).map((key) => ({
    wch: Math.max(
      key.length,
      ...data.map((row) => String(row[key] ?? '').length)
    ) + 2,
  }))
  worksheet['!cols'] = colWidths

  XLSX.writeFile(workbook, `${filename}.xlsx`)
}

/**
 * Exporta múltiples hojas a un archivo .xlsx
 * @param {Array<{ sheetName: string, data: Object[] }>} sheets
 * @param {string} filename
 */
export function exportSheetsToExcel(sheets = [], filename = 'exportacion') {
  const workbook = XLSX.utils.book_new()
  for (const { sheetName = 'Datos', data = [] } of sheets) {
    const rows = Array.isArray(data) && data.length > 0 ? data : [{ Mensaje: 'Sin registros en el rango seleccionado' }]
    const worksheet = XLSX.utils.json_to_sheet(rows)
    const colWidths = Object.keys(rows[0] ?? {}).map((key) => ({
      wch: Math.min(
        50,
        Math.max(
          key.length,
          ...rows.map((row) => String(row[key] ?? '').length)
        ) + 2
      ),
    }))
    worksheet['!cols'] = colWidths
    XLSX.utils.book_append_sheet(workbook, worksheet, String(sheetName).slice(0, 31))
  }
  XLSX.writeFile(workbook, `${filename}.xlsx`)
}

/**
 * Formatea número como moneda peruana
 */
export const formatCurrency = (value) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value)

/**
 * Formatea fecha a locale español
 */
export const formatDate = (dateStr) =>
  new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(dateStr))
