import { useState, useEffect, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { ArrowUpTrayIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { toast } from '../../../utils/toast.js'

const inputCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none'

function getCurrentPeriodo() {
  const now = new Date()
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
}

function normalizeSireRow(raw) {
  const get = (...keys) => {
    for (const k of keys) {
      if (raw[k] !== undefined && raw[k] !== null && String(raw[k]).trim() !== '') return raw[k]
    }
    return ''
  }
  const fechaRaw = String(get('fecha_emision', 'Fecha Emisión', 'Fecha de Emisión', 'F. Emisión', 'fecha') || '').slice(0, 10)
  return {
    proveedor_ruc: String(get('proveedor_ruc', 'RUC', 'ruc', 'Nro Doc Identidad', 'Nro. Doc.')).trim(),
    proveedor_nombre: String(get('proveedor_nombre', 'Razón Social', 'Razon Social', 'Apellidos y Nombres / Razón Social', 'Proveedor') || 'PROVEEDOR SIRE').trim(),
    tipo_comprobante: String(get('tipo_comprobante', 'Tipo CP', 'Tipo', 'tipo_comprobante_id') || '01').padStart(2, '0'),
    serie: String(get('serie', 'Serie', 'Serie del CDP')).trim().toUpperCase(),
    correlativo: String(get('correlativo', 'Correlativo', 'Nro CP', 'Número')).trim(),
    fecha_emision: fechaRaw || new Date().toISOString().slice(0, 10),
    monto_neto: Number(get('monto_neto', 'BI Gravado DG', 'Base Imponible', 'Neto', 'subtotal') || 0),
    monto_igv: Number(get('monto_igv', 'IGV / IPM DG', 'IGV', 'igv') || 0),
    monto_total: Number(get('monto_total', 'Total CP', 'Total', 'total') || 0),
    moneda: String(get('moneda', 'Moneda', 'id_moneda') || 'PEN').toUpperCase(),
  }
}

export function ImportarSireModal({ isOpen, onClose, periodoInicial, onSuccess }) {
  const [periodo, setPeriodo] = useState(periodoInicial || getCurrentPeriodo())
  const [registros, setRegistros] = useState([])
  const [manual, setManual] = useState({
    proveedor_ruc: '',
    proveedor_nombre: '',
    tipo_comprobante: '01',
    serie: '',
    correlativo: '',
    fecha_emision: new Date().toISOString().slice(0, 10),
    monto_neto: '',
    monto_igv: '',
    monto_total: '',
    moneda: 'PEN',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setPeriodo(periodoInicial || getCurrentPeriodo())
      setRegistros([])
    }
  }, [isOpen, periodoInicial])

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' })
      const parsed = json.map(normalizeSireRow).filter((r) => r.proveedor_ruc && r.serie && r.correlativo)
      if (parsed.length === 0) {
        toast.warning('Sin registros válidos', 'No se detectaron columnas válidas (RUC, Serie, Correlativo).')
        return
      }
      setRegistros(parsed)
      toast.success('Archivo SIRE leído', `Se cargaron ${parsed.length} comprobantes para importar.`)
    } catch (err) {
      toast.error('Error al leer archivo', err.message || 'Formato inválido')
    } finally {
      e.target.value = ''
    }
  }

  const handleAddManual = () => {
    if (!manual.proveedor_ruc.trim() || !manual.serie.trim() || !manual.correlativo.trim()) {
      toast.warning('Campos obligatorios', 'Ingrese RUC, Serie y Correlativo.')
      return
    }
    const row = normalizeSireRow(manual)
    setRegistros((prev) => [...prev, row])
    setManual((m) => ({
      ...m,
      proveedor_ruc: '',
      proveedor_nombre: '',
      serie: '',
      correlativo: '',
      monto_neto: '',
      monto_igv: '',
      monto_total: '',
    }))
  }

  const handleConfirm = async () => {
    if (!/^\d{6}$/.test(periodo.trim())) {
      toast.warning('Periodo inválido', 'El periodo debe tener formato YYYYMM (ej. 202612).')
      return
    }
    if (registros.length === 0) {
      toast.warning('Sin registros', 'Cargue un archivo SIRE (.xlsx/.csv) o agregue al menos una fila.')
      return
    }
    setIsSubmitting(true)
    const res = await comprasController.importarSire({
      periodo: periodo.trim(),
      registros,
    })
    setIsSubmitting(false)
    if (res.success) {
      const d = res.data || {}
      toast.success(
        'SIRE importado',
        `Insertados: ${d.insertados || 0} · Conciliados: ${d.conciliados || 0} · Discrepancias: ${d.discrepancias || 0}`
      )
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('Error al importar SIRE', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="3xl"
      title="Importar Propuesta RCE SIRE SUNAT"
      subtitle="Cruce automático contra compras formales registradas (R41 / R69)"
      confirmText="Importar Lote SIRE"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Periodo Tributario (YYYYMM) *
            </label>
            <input
              type="text"
              maxLength={6}
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value.replace(/\D/g, ''))}
              className={inputCls}
              placeholder="202612"
            />
          </div>
          <div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-900/30 border border-[#01a59c]/40 text-[#01a59c] font-bold cursor-pointer hover:bg-teal-100/70 transition-colors">
              <ArrowUpTrayIcon className="h-4 w-4" />
              Cargar Excel / CSV SIRE
              <input
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="text-[11px] font-bold uppercase text-slate-500">O agregar registro manualmente</div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input
              type="text"
              placeholder="RUC"
              value={manual.proveedor_ruc}
              onChange={(e) => setManual((p) => ({ ...p, proveedor_ruc: e.target.value }))}
              className={inputCls}
            />
            <input
              type="text"
              placeholder="Razón Social"
              value={manual.proveedor_nombre}
              onChange={(e) => setManual((p) => ({ ...p, proveedor_nombre: e.target.value }))}
              className={`${inputCls} sm:col-span-2`}
            />
            <input
              type="text"
              placeholder="Serie (F001)"
              value={manual.serie}
              onChange={(e) => setManual((p) => ({ ...p, serie: e.target.value.toUpperCase() }))}
              className={inputCls}
            />
            <input
              type="text"
              placeholder="Correlativo"
              value={manual.correlativo}
              onChange={(e) => setManual((p) => ({ ...p, correlativo: e.target.value }))}
              className={inputCls}
            />
            <input
              type="number"
              step="0.01"
              placeholder="Total"
              value={manual.monto_total}
              onChange={(e) => setManual((p) => ({ ...p, monto_total: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleAddManual}
              className="px-3 py-1.5 rounded-lg bg-[#01a59c] text-white text-xs font-bold hover:bg-[#018e86] cursor-pointer"
            >
              + Agregar Fila
            </button>
          </div>
        </div>

        <div className="table-container max-h-56 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="table-thead">
              <tr>
                <th className="px-3 py-2">RUC</th>
                <th className="px-3 py-2">Proveedor</th>
                <th className="px-3 py-2">Comprobante</th>
                <th className="px-3 py-2">Emisión</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {registros.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                    Sin registros cargados aún.
                  </td>
                </tr>
              ) : (
                registros.map((r, i) => (
                  <tr key={`${r.proveedor_ruc}-${r.serie}-${r.correlativo}-${i}`}>
                    <td className="px-3 py-1.5 font-mono">{r.proveedor_ruc}</td>
                    <td className="px-3 py-1.5">{r.proveedor_nombre}</td>
                    <td className="px-3 py-1.5 font-mono">
                      {r.tipo_comprobante} {r.serie}-{r.correlativo}
                    </td>
                    <td className="px-3 py-1.5 font-mono">{r.fecha_emision}</td>
                    <td className="px-3 py-1.5 text-right font-mono font-bold">
                      {r.moneda} {Number(r.monto_total || 0).toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  )
}

export function ConciliarSireModal({ isOpen, onClose, sireRow, compras = [], onSuccess }) {
  const [compraId, setCompraId] = useState('')
  const [forzar, setForzar] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setCompraId('')
      setForzar(false)
    }
  }, [isOpen, sireRow?.id])

  const options = useMemo(() => {
    return compras
      .filter((c) => c.es_formal && c.estado !== 'ANULADO')
      .map((c) => ({
        value: c.id,
        label: `${c.serie}-${c.correlativo} · ${c.proveedor_razon_social || ''}`,
        sublabel: `${c.id_moneda} ${Number(c.total || 0).toFixed(2)} (${c.proveedor_ruc || ''})`,
      }))
  }, [compras])

  const compraSel = compras.find((c) => c.id === compraId)
  const hayDiscrepancia =
    compraSel &&
    sireRow &&
    (String(compraSel.id_moneda || 'PEN') !== String(sireRow.moneda || 'PEN') ||
      Math.abs(Number(compraSel.total || 0) - Number(sireRow.monto_total || 0)) > 0.5)

  if (!sireRow) return null

  const handleConfirm = async () => {
    if (!compraId) {
      toast.warning('Seleccione compra', 'Debe elegir una compra formal del ERP para conciliar.')
      return
    }
    if (hayDiscrepancia && !forzar) {
      toast.warning('Discrepancia detectada', 'Marque la confirmación explícita para forzar conciliación (R69).')
      return
    }
    setIsSubmitting(true)
    const res = await comprasController.conciliarSire(sireRow.id, { compra_id: compraId, forzar })
    setIsSubmitting(false)
    if (res.success) {
      toast.success('SIRE conciliado', 'El comprobante quedó marcado como CONCILIADO.')
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('No se pudo conciliar', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title="Conciliar Registro SIRE con Compra"
      subtitle={`${sireRow.tipo_comprobante} ${sireRow.serie}-${sireRow.correlativo} · ${sireRow.proveedor_nombre}`}
      confirmText="Conciliar"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-2">
          <div>
            <span className="text-slate-500">RUC Proveedor:</span>{' '}
            <strong className="font-mono">{sireRow.proveedor_ruc}</strong>
          </div>
          <div>
            <span className="text-slate-500">Total SUNAT SIRE:</span>{' '}
            <strong className="font-mono">
              {sireRow.moneda} {Number(sireRow.monto_total || 0).toFixed(2)}
            </strong>
          </div>
        </div>

        <SearchableSelect
          label="Compra Formal del ERP *"
          options={options}
          value={compraId}
          onChange={(val) => setCompraId(val || '')}
          allowEmpty={false}
          placeholder="Buscar por serie, proveedor o RUC..."
        />

        {hayDiscrepancia && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 space-y-2">
            <p className="font-bold text-amber-800 dark:text-amber-300">
              Discrepancia detectada entre Compra ({compraSel.id_moneda} {Number(compraSel.total || 0).toFixed(2)}) y SIRE ({sireRow.moneda} {Number(sireRow.monto_total || 0).toFixed(2)}) (R69).
            </p>
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
              <input
                type="checkbox"
                checked={forzar}
                onChange={(e) => setForzar(e.target.checked)}
                className="accent-[#01a59c]"
              />
              Confirmar y forzar conciliación bajo responsabilidad del usuario
            </label>
          </div>
        )}
      </div>
    </Modal>
  )
}
