import Modal from '../../../components/ui/Modal.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { formatearFechaHora } from '../../../utils/Operaciones.js'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'

/**
 * Modal de auditoría para la anulación lógica de un movimiento de gaveta en caja.
 * Presenta el detalle auditado del registro y exige el motivo obligatorio.
 */
export default function AnularMovimientoModal({
  isOpen,
  onClose,
  movimiento,
  motivo,
  onMotivoChange,
  onConfirm,
  isProcessing = false,
  identificadorCaja
}) {
  if (!isOpen || !movimiento) return null

  const esIngreso = movimiento.tipo_movimiento === 'INGRESO'
  const motivoValido = Boolean(String(motivo || '').trim())

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="md"
      title="Auditoría de Anulación de Movimiento"
      subtitle={identificadorCaja ? `Caja: ${identificadorCaja}` : undefined}
      confirmText="Confirmar Anulación"
      confirmVariant="danger"
      confirmDisabled={!motivoValido}
      onConfirm={onConfirm}
      isProcessing={isProcessing}
    >
      <div className="space-y-4 text-xs">
        <KpiSummary
          className="py-1"
          items={[
            {
              label: `Monto a Revertir (${esIngreso ? 'Ingreso' : 'Egreso'})`,
              value: Number(movimiento.monto_total || 0),
              currency: true,
              prefix: esIngreso ? '+ S/' : '- S/',
              tone: esIngreso ? 'teal' : 'danger',
              sub: esIngreso ? 'Se descontará del saldo en gaveta' : 'Se reintegrará al saldo en gaveta'
            }
          ]}
        />

        <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Concepto</span>
            <span className="font-bold text-slate-900 dark:text-white text-right">
              {movimiento.concepto || '-'}
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Tipo de Movimiento</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                esIngreso
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              {movimiento.tipo_movimiento}
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Fecha de Registro</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {formatearFechaHora(movimiento.created_at)}
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Registrado por</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {movimiento.usuario_nombre || 'Usuario'}
            </span>
          </div>
          {movimiento.observacion && (
            <div className="px-3.5 py-2.5 space-y-1">
              <span className="text-slate-500 dark:text-slate-400 block">Observación original</span>
              <p className="text-slate-700 dark:text-slate-200 font-medium">
                {movimiento.observacion}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200">
          <ExclamationTriangleIcon className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed">
            La anulación es <strong>lógica y auditada</strong>: quedará registrada en la bitácora del turno con su usuario, fecha/hora y motivo, y revertirá automáticamente el impacto en el saldo de gaveta.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            Motivo de anulación <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            value={motivo}
            onChange={(e) => onMotivoChange(e.target.value)}
            placeholder="Describa el motivo por el cual se anula este movimiento (obligatorio para auditoría)..."
            className="input-field resize-none"
          />
          {!motivoValido && (
            <p className="mt-1 text-[11px] text-slate-400">
              Ingrese un motivo para habilitar la confirmación de anulación.
            </p>
          )}
        </div>
      </div>
    </Modal>
  )
}
