import { useState, useEffect } from 'react'
import ModalConfirmacion from '../../../components/ui/ModalConfirmacion.jsx'
import { guiasController } from '../controllers/guiasController.js'
import { toast } from '../../../utils/toast.js'

export default function AnularGuiaModal({ isOpen, onClose, guia, onSuccess }) {
  const [motivo, setMotivo] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen) setMotivo('')
  }, [isOpen, guia?.id])

  if (!guia) return null

  const requiereMotivoLargo = guia.estado_sunat === 'ACEPTADO'

  const handleConfirm = async () => {
    const clean = motivo.trim()
    if (!clean) {
      toast.warning('Motivo obligatorio', 'Debe indicar el motivo de anulación de la guía (R186).')
      return
    }
    if (requiereMotivoLargo && clean.length < 10) {
      toast.warning(
        'Motivo insuficiente',
        'La guía figura ACEPTADA en SUNAT; detalle un motivo de al menos 10 caracteres (R186).'
      )
      return
    }

    setIsSubmitting(true)
    const res = await guiasController.anular(guia.id, { motivo: clean })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        'Guía anulada',
        `La guía ${guia.serie}-${String(guia.correlativo).padStart(6, '0')} fue anulada sin alterar inventario.`
      )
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
      title="Anular Guía de Remisión"
      confirmText="Confirmar Anulación"
      message={
        <div className="space-y-3 text-left">
          <p className="text-xs text-slate-600 dark:text-slate-300 text-center">
            ¿Está seguro de anular la guía{' '}
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {guia.serie}-{String(guia.correlativo || '').padStart(6, '0')}
            </span>
            ? Esta operación realiza baja lógica y conserva el kárdex intacto (R185, R186).
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Motivo de anulación * {requiereMotivoLargo && <span className="text-amber-600">(mín. 10 caracteres por SUNAT)</span>}
            </label>
            <textarea
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: Error en dirección de llegada o cambio de unidad de transporte..."
              className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none"
            />
          </div>
        </div>
      }
    />
  )
}
