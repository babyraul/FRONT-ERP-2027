/** Fecha local en formato YYYY-MM-DD (evita desfase UTC de toISOString). */
export const toDateStr = (d = new Date()) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const getTodayStr = () => toDateStr(new Date())
