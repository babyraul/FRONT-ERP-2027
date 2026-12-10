import React, { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { cuentasPorCobrarController } from '../controllers/cuentasPorCobrarController.js'
import { toast } from '../../../utils/toast.js'

export default function ReprogramarCuotasModal({ isOpen, onClose, cuenta, onSuccess }) {
  const [cuotas, setCuotas] = useState([])
  const [motivo, setMotivo] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen || !cuenta) return
    const pendientes = (cuenta.detalles || [])
      .filter((d) => d.estado === 'PENDIENTE')
      .map((d) => ({
        numero_cuota: d.numero_cuota,
        monto: Number(d.monto_visual ?? (Number(d.monto || 0) / 100)).toFixed(2),
        fecha_programada: String(d.fecha_programada || '').slice(0, 10)
      }))
    setCuotas(pendientes)
    setMotivo('')
  }, [isOpen, cuenta])

  const saldoPendiente = Number(cuenta?.saldo_pendiente_visual ?? (Number(cuenta?.saldo_pendiente || 0) / 100))
  const sumaActual = cuotas.reduce((acc, c) => acc + Number(c.monto || 0), 0)

  const handleConfirm = async () => {
    if (cuotas.length === 0) {
      toast.error('Sin cuotas pendientes', 'No hay cuotas pendientes para reprogramar.')
      return
    }
    if (cuotas.some((c) => Number(c.monto || 0) <= 0 || !c.fecha_programada)) {
      toast.error('Datos incompletos', 'Todas las cuotas requieren monto > 0 y fecha válida.')
      return
    }
    if (Math.round(sumaActual * 100) !== Math.round(saldoPendiente * 100)) {
      toast.error(
        'Suma no cuadra',
        `La suma de cuotas (${sumaActual.toFixed(2)}) debe igualar el saldo pendiente (${saldoPendiente.toFixed(2)}).`
      )
      return
    }

    setIsSubmitting(true)
    const res = await cuentasPorCobrarController.reprogramar(cuenta.id, {
      cuotas: cuotas.map((c) => ({
        numero_cuota: c.numero_cuota,
        monto: Number(c.monto),
        fecha_programada: c.fecha_programada
      })),
      motivo: motivo.trim() || 'Reprogramación de cuotas'
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Cronograma reprogramado', 'Las cuotas pendientes fueron actualizadas.')
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al reprogramar', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title="Reprogramar Cuotas Pendientes"
      subtitle={`Saldo pendiente a distribuir: S/ ${saldoPendiente.toFixed(2)}`}
      confirmText="Guardar Reprogramación"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        <div className="table-container max-h-64 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="table-thead">
              <tr>
                <th className="p-2 text-center">Cuota</th>
                <th className="p-2 text-center">Fecha Programada</th>
                <th className="p-2 text-right">Monto (S/)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cuotas.map((c, idx) => (
                <tr key={idx}>
                  <td className="p-2 text-center font-bold">#{c.numero_cuota}</td>
                  <td className="p-2 text-center">
                    <input
                      type="date"
                      value={c.fecha_programada}
                      onChange={(e) => {
                        const val = e.target.value
                        setCuotas((prev) => prev.map((it, i) => (i === idx ? { ...it, fecha_programada: val } : it)))
                      }}
                      className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                  </td>
                  <td className="p-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={c.monto}
                      onChange={(e) => {
                        const val = e.target.value
                        setCuotas((prev) => prev.map((it, i) => (i === idx ? { ...it, monto: val } : it)))
                      }}
                      className="w-28 px-2 py-1 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-between font-mono font-bold px-2">
          <span>Suma programada:</span>
          <span className={Math.round(sumaActual * 100) === Math.round(saldoPendiente * 100) ? 'text-emerald-600' : 'text-rose-600'}>
            S/ {sumaActual.toFixed(2)} / S/ {saldoPendiente.toFixed(2)}
          </span>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Motivo de Reprogramación
          </label>
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Acuerdo con el cliente..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
