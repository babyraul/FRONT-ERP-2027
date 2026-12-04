import { useRef, useState } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { toast } from '../../../utils/toast'
import { movalmacenController } from '../controllers/movalmacen'

export default function CreditFormModal({ isOpen, onClose, movimiento, totalCalculado, onProcessed }) {
  const [tipoPago, setTipoPago] = useState('12')
  const [cantDias, setCantDias] = useState(30)
  const [cantCuotas, setCantCuotas] = useState(1)
  const [isProcessing, setIsProcessing] = useState(false)
  const debounceRef = useRef(null)

  const handleConfirm = () => {
    if (isProcessing) return
    if (tipoPago === '6' && (Number(cantDias) <= 0 || Number(cantCuotas) <= 0)) {
      toast.error('Validación', 'Para crédito debe indicar días y cuotas mayores a 0.')
      return
    }

    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      setIsProcessing(true)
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
    }, 500)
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
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">Total a procesar</span>
          <span className="text-xl font-black text-[#01a59c]">
            S/ {Number(totalCalculado || movimiento?.total || 0).toFixed(2)}
          </span>
        </div>

        <SearchableSelect
          label="Tipo de Pago"
          allowEmpty={false}
          options={[
            { value: '12', label: 'Contado / Efectivo' },
            { value: '6', label: 'Crédito' }
          ]}
          value={tipoPago}
          onChange={setTipoPago}
        />

        {tipoPago === '6' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Cantidad de días
              </label>
              <input
                type="number"
                min={1}
                value={cantDias}
                onChange={(e) => setCantDias(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300 mb-1">
                Cantidad de cuotas
              </label>
              <input
                type="number"
                min={1}
                value={cantCuotas}
                onChange={(e) => setCantCuotas(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
