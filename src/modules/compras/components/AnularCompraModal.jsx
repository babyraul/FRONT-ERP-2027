import { useState, useEffect } from 'react'
import ModalConfirmacion from '../../../components/ui/ModalConfirmacion.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { toast } from '../../../utils/toast.js'

export default function AnularCompraModal({ isOpen, onClose, compra, onSuccess }) {
  const [motivo, setMotivo] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) setMotivo('')
  }, [isOpen, compra?.id])

  if (!compra) return null

  const handleConfirm = async () => {
    if (!motivo.trim()) {
      toast.warning('Motivo obligatorio', 'Debe indicar el motivo de anulación (R74).')
      return
    }
    setIsSubmitting(true)
    const res = await comprasController.anular(compra.id, { motivo: motivo.trim() })
    setIsSubmitting(false)
    if (res.success) {
      toast.success('Compra anulada', `El comprobante ${compra.serie}-${compra.correlativo} fue anulado.`)
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('No se pudo anular', res.message)
    }
  }

  return (
    <ModalConfirmacion
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      variant="danger"
      isLoading={isSubmitting}
      title="Anular Compra"
      confirmText="Confirmar Anulación"
      message={
        <div className="space-y-3 text-left">
          <p className="text-xs text-slate-600 dark:text-slate-300 text-center">
            ¿Está seguro de anular el comprobante{' '}
            <span className="font-bold text-slate-900 dark:text-white">
              {compra.serie}-{compra.correlativo}
            </span>
            ? Se anulará también su Cuenta por Pagar asociada (solo permitido si está PENDIENTE de recepción y con 0 pagos).
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Motivo de anulación *
            </label>
            <textarea
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: Error de digitación en proveedor o comprobante reemplazado..."
              className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none"
            />
          </div>
        </div>
      }
    />
  )
}
