import { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { toast } from '../../../utils/toast.js'

export default function ValesModal({ isOpen, onClose, sesion, onSuccess }) {
  const [beneficiarioNombre, setBeneficiarioNombre] = useState('')
  const [montoEntregado, setMontoEntregado] = useState('')
  const [concepto, setConcepto] = useState('')
  const [fechaLimite, setFechaLimite] = useState(getTodayStr)
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setBeneficiarioNombre('')
    setMontoEntregado('')
    setConcepto('')
    setFechaLimite(getTodayStr())
    setObservacion('')
  }, [isOpen])

  if (!sesion) return null

  const handleConfirm = async () => {
    const montoNum = Number(montoEntregado || 0)
    if (!beneficiarioNombre.trim()) {
      toast.error('Beneficiario obligatorio', 'Ingrese el nombre de quien recibe el dinero a rendir.')
      return
    }
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      toast.error('Monto inválido', 'El monto entregado debe ser mayor a 0.')
      return
    }
    if (!concepto.trim()) {
      toast.error('Concepto obligatorio', 'Indique el motivo de la entrega a rendir.')
      return
    }

    setIsSubmitting(true)
    const res = await cajaChicaController.entregarVale(sesion.id, {
      beneficiario_nombre: beneficiarioNombre.trim(),
      monto_entregado: montoNum,
      concepto: concepto.trim(),
      fecha_limite: fechaLimite || getTodayStr(),
      observacion: observacion.trim() || null
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Vale entregado', `Vale ${res.data?.vale?.correlativo || ''} emitido correctamente.`)
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al entregar vale', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="md"
      title="Entregar Vale Provisional (A Rendir)"
      subtitle={`Sesión: ${sesion.caja_nombre || sesion.id.slice(0, 8)}`}
      confirmText="Entregar Dinero"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Beneficiario / Colaborador *</label>
          <input
            type="text"
            value={beneficiarioNombre}
            onChange={(e) => setBeneficiarioNombre(e.target.value)}
            placeholder="Ej. Juan Pérez (Motorizado)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Monto Entregado *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={montoEntregado}
              onChange={(e) => setMontoEntregado(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Fecha Límite Rendición *</label>
            <input
              type="date"
              value={fechaLimite}
              onChange={(e) => setFechaLimite(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </div>
        </div>
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Concepto *</label>
          <input
            type="text"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Ej. Combustible y peajes reparto norte"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observación (opcional)</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
