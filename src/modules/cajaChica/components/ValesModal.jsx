import { useState, useEffect, useRef } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { cajaChicaController, createIdempotencyKey } from '../controllers/cajaChicaController.js'
import { toast } from '../../../utils/toast.js'

export default function ValesModal({
  isOpen,
  onClose,
  sesion,
  caja = null,
  efectivoDisponible = null,
  puedeVerTotales = true,
  onSuccess,
  variant = 'inline'
}) {
  const [beneficiarioNombre, setBeneficiarioNombre] = useState('')
  const [montoEntregado, setMontoEntregado] = useState('')
  const [concepto, setConcepto] = useState('')
  const [fechaLimite, setFechaLimite] = useState(getTodayStr)
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  useEffect(() => {
    if (!isOpen) return
    idempotencyKeyRef.current = createIdempotencyKey()
    setBeneficiarioNombre('')
    setMontoEntregado('')
    setConcepto('')
    setFechaLimite(getTodayStr())
    setObservacion('')
  }, [isOpen])

  if (!sesion) return null

  const monedaCaja = String(caja?.moneda_id || sesion?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const tieneControlEfectivo = puedeVerTotales && efectivoDisponible !== null && efectivoDisponible !== undefined
  const montoNum = Number(montoEntregado || 0)
  const excedeEfectivo = tieneControlEfectivo && montoNum > Number(efectivoDisponible)

  const handleConfirm = async () => {
    if (!beneficiarioNombre.trim()) {
      toast.error('Beneficiario obligatorio', 'Ingrese el nombre de quien recibe el dinero a rendir.')
      return
    }
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      toast.error('Monto inválido', 'El monto entregado debe ser mayor a 0.')
      return
    }
    if (excedeEfectivo) {
      toast.error(
        'Efectivo insuficiente',
        `Solo dispone de ${simboloMoneda} ${Number(efectivoDisponible).toFixed(2)} en efectivo físico.`
      )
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
    }, idempotencyKeyRef.current)
    setIsSubmitting(false)

    if (res.success) {
      idempotencyKeyRef.current = createIdempotencyKey()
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
      variant={variant}
      size="md"
      title="Entregar Vale Provisional (A Rendir)"
      confirmText="Entregar Dinero"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        {tieneControlEfectivo && (
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between ">
            <span className="text-slate-500">Efectivo físico disponible (solo efectivo):</span>
            <strong className={excedeEfectivo ? 'text-rose-600' : 'text-[#01a59c]'}>
              {simboloMoneda} {Number(efectivoDisponible).toFixed(2)}
            </strong>
          </div>
        )}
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
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Monto Entregado ({simboloMoneda}) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={montoEntregado}
              onChange={(e) => setMontoEntregado(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900  font-bold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Fecha Límite Rendición *</label>
            <input
              type="date"
              value={fechaLimite}
              onChange={(e) => setFechaLimite(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 "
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
