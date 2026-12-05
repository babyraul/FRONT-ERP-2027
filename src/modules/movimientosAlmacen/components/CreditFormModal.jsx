import { useEffect, useRef, useState } from 'react'
import { BanknotesIcon, CalendarDaysIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import { toast } from '../../../utils/toast'
import { movalmacenController } from '../controllers/movalmacen'

const fieldCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none transition-all text-sm font-bold dark:text-white'

export default function CreditFormModal({ isOpen, onClose, movimiento, totalCalculado, onProcessed }) {
  const [tipoPago, setTipoPago] = useState('12')
  const [cantDias, setCantDias] = useState(30)
  const [cantCuotas, setCantCuotas] = useState(1)
  const [isProcessing, setIsProcessing] = useState(false)
  const debounceRef = useRef(null)

  useEffect(() => {
    if (isOpen) {
      setTipoPago('12')
      setCantDias(30)
      setCantCuotas(1)
      setIsProcessing(false)
    }
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [isOpen, movimiento?.id])

  const handleConfirm = () => {
    if (isProcessing) return
    if (tipoPago === '6' && (Number(cantDias) <= 0 || Number(cantCuotas) <= 0)) {
      toast.error('Validación', 'Para crédito debe indicar días y cuotas mayores a 0.')
      return
    }

    setIsProcessing(true)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      const res = await movalmacenController.procesar(movimiento.id, {
        id_tipo_pago: tipoPago,
        cant_dias: tipoPago === '6' ? Number(cantDias) : 0,
        cant_cuotas: tipoPago === '6' ? Number(cantCuotas) : 0
      })
      setIsProcessing(false)

      if (!res.success) {
        toast.error('Error al procesar', res.message)
        return
      }
      toast.success('Procesado', 'El movimiento de almacén se procesó correctamente.')
      onProcessed(res.data)
    }, 300)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Procesar Movimiento de Almacén"
      subtitle={`Documento: ${movimiento?.nro_documento_sunat || movimiento?.numero || '-'}`}
      size="md"
      variant="modal"
      confirmText="Procesar"
      onConfirm={handleConfirm}
      isProcessing={isProcessing}
    >
      <div className="space-y-4 animate-in fade-in duration-150">
        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-600 dark:text-slate-300">Total a procesar</span>
          <span className="text-xl font-black text-[#01a59c]">
            S/ {Number(totalCalculado || movimiento?.total || 0).toFixed(2)}
          </span>
        </div>

        {/* Selector rápido de 1 clic */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Condición de Pago
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setTipoPago('12')}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                tipoPago === '12'
                  ? 'bg-white dark:bg-slate-900 text-[#01a59c] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BanknotesIcon className="h-4 w-4" />
              <span>Contado / Efectivo</span>
            </button>
            <button
              type="button"
              onClick={() => setTipoPago('6')}
              className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                tipoPago === '6'
                  ? 'bg-white dark:bg-slate-900 text-[#01a59c] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarDaysIcon className="h-4 w-4" />
              <span>Crédito</span>
            </button>
          </div>
        </div>

        {tipoPago === '6' && (
          <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 animate-in fade-in duration-150">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Días por cuota
                </label>
                <input
                  type="number"
                  min={1}
                  value={cantDias}
                  onChange={(e) => setCantDias(e.target.value)}
                  className={fieldCls}
                />
                <div className="flex gap-1 mt-1.5">
                  {[15, 30, 45, 60].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCantDias(d)}
                      className={`flex-1 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                        Number(cantDias) === d
                          ? 'bg-[#01a59c] text-white border-[#01a59c]'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Cantidad de cuotas
                </label>
                <input
                  type="number"
                  min={1}
                  value={cantCuotas}
                  onChange={(e) => setCantCuotas(e.target.value)}
                  className={fieldCls}
                />
                <div className="flex gap-1 mt-1.5">
                  {[1, 2, 3, 4].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCantCuotas(c)}
                      className={`flex-1 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                        Number(cantCuotas) === c
                          ? 'bg-[#01a59c] text-white border-[#01a59c]'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {c}x
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
