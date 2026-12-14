import { useState, useEffect, useMemo } from 'react'
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { toast } from '../../../utils/toast.js'

const TIPOS_COMP = [
  { value: '01', label: '01 - Factura' },
  { value: '03', label: '03 - Boleta' },
  { value: '00', label: '00 - Recibo / Ticket' }
]

const emptyItem = () => ({
  concepto: '',
  categoria_id: '',
  tipo_comprobante_id: '',
  serie: '',
  correlativo: '',
  proveedor_ruc: '',
  fecha_comprobante: getTodayStr(),
  total: ''
})

export default function RendirValeModal({ isOpen, onClose, vale, onSuccess, variant = 'inline' }) {
  const [categorias, setCategorias] = useState([])
  const [items, setItems] = useState([emptyItem()])
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setItems([{ ...emptyItem(), concepto: vale?.concepto || '' }])
    setObservacion('')
    cajaChicaController.listarCategorias().then((res) => {
      if (res.success) setCategorias(res.data || [])
    })
  }, [isOpen, vale])

  const catOptions = useMemo(
    () => categorias.map((c) => ({ value: c.id, label: c.nombre })),
    [categorias]
  )

  if (!vale) return null

  const entregado = Number(vale.monto_entregado || 0)
  const totalRendido = items.reduce((acc, it) => acc + (Number(it.total) || 0), 0)
  const vuelto = totalRendido < entregado ? entregado - totalRendido : 0
  const adicional = totalRendido > entregado ? totalRendido - entregado : 0

  const updateItem = (idx, field, val) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it)))
  }

  const handleConfirm = async () => {
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (!it.concepto.trim()) {
        toast.error('Concepto requerido', `Ingrese el concepto en el gasto #${i + 1}.`)
        return
      }
      if (!Number(it.total) || Number(it.total) <= 0) {
        toast.error('Monto inválido', `El monto del gasto #${i + 1} debe ser mayor a 0.`)
        return
      }
    }

    setIsSubmitting(true)
    const res = await cajaChicaController.rendirVale(vale.id, {
      items: items.map((it) => ({
        concepto: it.concepto.trim(),
        categoria_id: it.categoria_id || null,
        tipo_comprobante_id: it.tipo_comprobante_id || null,
        serie: it.serie.trim() || null,
        correlativo: it.correlativo.trim() || null,
        proveedor_ruc: it.proveedor_ruc.trim() || null,
        fecha_comprobante: it.fecha_comprobante || getTodayStr(),
        total: Number(it.total)
      })),
      observacion: observacion.trim() || null
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Vale rendido', `Se liquidó el vale ${vale.correlativo}.`)
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al rendir vale', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      size="2xl"
      title={`Rendir Vale · ${vale.correlativo}`}
      subtitle={`${vale.beneficiario_nombre} · Entregado: S/ ${entregado.toFixed(2)}`}
      confirmText="Liquidar Vale"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono">
          <div>
            <span className="text-slate-400 block">Entregado</span>
            <span className="font-bold">S/ {entregado.toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Rendido</span>
            <span className="font-bold text-rose-600">S/ {totalRendido.toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">{adicional > 0 ? 'Reembolso Adic.' : 'Vuelto a Caja'}</span>
            <span className={`font-black ${adicional > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              S/ {(adicional > 0 ? adicional : vuelto).toFixed(2)}
            </span>
          </div>
        </div>

        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {items.map((it, idx) => (
            <div key={idx} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">Comprobante / Gasto #{idx + 1}</span>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={it.concepto}
                    onChange={(e) => updateItem(idx, 'concepto', e.target.value)}
                    placeholder="Concepto del gasto *"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={it.total}
                    onChange={(e) => updateItem(idx, 'total', e.target.value)}
                    placeholder="Monto *"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <SearchableSelect
                  options={catOptions}
                  value={it.categoria_id}
                  onChange={(v) => updateItem(idx, 'categoria_id', v)}
                  placeholder="Categoría..."
                  emptyOptionLabel="-- Sin categoría --"
                />
                <SearchableSelect
                  options={TIPOS_COMP}
                  value={it.tipo_comprobante_id}
                  onChange={(v) => updateItem(idx, 'tipo_comprobante_id', v)}
                  placeholder="Tipo doc..."
                  emptyOptionLabel="-- Sin doc --"
                />
                <input
                  type="text"
                  value={it.serie}
                  onChange={(e) => updateItem(idx, 'serie', e.target.value.toUpperCase())}
                  placeholder="Serie (F001)"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
                <input
                  type="text"
                  value={it.correlativo}
                  onChange={(e) => updateItem(idx, 'correlativo', e.target.value)}
                  placeholder="Correlativo"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, emptyItem()])}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-dashed border-[#01a59c] text-[#01a59c] font-bold hover:bg-teal-50 cursor-pointer"
        >
          <PlusIcon className="h-4 w-4" />
          Agregar otro gasto al vale
        </button>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observación de liquidación</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Detalle de vuelto o cierre del vale..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
