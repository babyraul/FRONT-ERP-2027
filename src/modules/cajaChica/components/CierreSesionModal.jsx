import { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { toast } from '../../../utils/toast.js'

export default function CierreSesionModal({ isOpen, onClose, sesion, onSuccess }) {
  const [montoDeclarado, setMontoDeclarado] = useState('')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen || !sesion) return
    const saldoTeorico =
      Number(sesion.monto_inicial || 0) +
      Number(sesion.monto_reembolsado || 0) -
      Number(sesion.monto_gastado || 0)
    setMontoDeclarado(saldoTeorico.toFixed(2))
    setObservacion('')
  }, [isOpen, sesion])

  if (!sesion) return null

  const saldoTeorico =
    Number(sesion.monto_inicial || 0) +
    Number(sesion.monto_reembolsado || 0) -
    Number(sesion.monto_gastado || 0)
  const declaradoNum = Number(montoDeclarado || 0)
  const diferencia = declaradoNum - saldoTeorico

  const handleConfirm = async () => {
    if (!Number.isFinite(declaradoNum) || declaradoNum < 0) {
      toast.error('Monto inválido', 'El monto declarado debe ser mayor o igual a 0.')
      return
    }
    setIsSubmitting(true)
    const res = await cajaChicaController.cerrarSesion(sesion.id, {
      monto_declarado: declaradoNum,
      metodo_pago_id: '1',
      observacion: observacion.trim() || null
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Sesión cerrada', 'Se registró el cierre y arqueo de caja chica.')
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al cerrar sesión', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="md"
      title="Cerrar Sesión de Caja Chica"
      subtitle={sesion.caja_nombre || sesion.id.slice(0, 8)}
      confirmText="Confirmar Cierre"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <div>
            <span className="text-slate-400 block">Inicial</span>
            <span className="font-mono font-bold">S/ {Number(sesion.monto_inicial || 0).toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Reposiciones</span>
            <span className="font-mono font-bold text-emerald-600">S/ {Number(sesion.monto_reembolsado || 0).toFixed(2)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Gastos</span>
            <span className="font-mono font-bold text-rose-600">S/ {Number(sesion.monto_gastado || 0).toFixed(2)}</span>
          </div>
        </div>

        <div className="flex justify-between items-center px-2 font-mono font-bold">
          <span>Saldo Teórico del Sistema:</span>
          <span>S/ {saldoTeorico.toFixed(2)}</span>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Efectivo Físico Declarado (S/) *
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={montoDeclarado}
            onChange={(e) => setMontoDeclarado(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-sm"
          />
        </div>

        <div className="flex justify-between items-center px-2 font-mono font-bold">
          <span>Diferencia:</span>
          <span className={Math.abs(diferencia) < 0.01 ? 'text-emerald-600' : 'text-amber-600'}>
            S/ {diferencia.toFixed(2)}
          </span>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observación (opcional)</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Nota de cierre o arqueo..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
