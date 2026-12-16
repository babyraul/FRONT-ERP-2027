import Modal from '../../../components/ui/Modal.jsx'
import { PaperAirplaneIcon } from '@heroicons/react/24/outline'

export default function ModalTransmitiendoSunat({
  isOpen,
  onClose,
  current = 0,
  total = 1,
  currentLabel = ''
}) {
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Transmitiendo a SUNAT / OSE"
      variant="modal"
      size="sm"
    >
      <div className="space-y-4 py-2">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-900/30 text-[#01a59c] animate-pulse">
            <PaperAirplaneIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Enviando comprobante {current} de {total}
            </p>
            {currentLabel && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comprobante: {currentLabel}
              </p>
            )}
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div
            className="h-full bg-[#01a59c] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Por favor espere mientras el operador OSE MiFacturaPerú procesa el envío.
        </p>
      </div>
    </Modal>
  )
}
