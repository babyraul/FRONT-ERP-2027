import { CheckCircle2, Circle, Loader2, AlertTriangle } from 'lucide-react'
import Modal from '../../../components/ui/Modal.jsx'

const SYNC_STEPS = [
  { key: 'EN_COLA', label: 'En cola de sincronización' },
  { key: 'AUTENTICANDO', label: 'Autenticando con SUNAT OAuth2' },
  { key: 'GENERANDO_TICKET', label: 'Solicitando exportación Propuesta RCE' },
  { key: 'ESPERANDO_SUNAT', label: 'Esperando generación de ticket en SUNAT' },
  { key: 'DESCARGANDO', label: 'Descargando reporte ZIP y parseando TXT' },
  { key: 'GUARDANDO', label: 'Guardando comprobantes en base de datos' },
  { key: 'COMPLETADO', label: 'Sincronización completada' },
]

export default function SireSyncModal({ isOpen, onClose, syncJob, syncError, periodoMMAAAA }) {
  const estadoActual = syncJob?.estado || 'EN_COLA'
  const currentIndex = SYNC_STEPS.findIndex((s) => s.key === estadoActual)
  const isError = Boolean(syncError || estadoActual === 'ERROR')
  const isDone = estadoActual === 'COMPLETADO' && !isError

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="md"
      title="Sincronización SIRE SUNAT"
      subtitle={`Período tributario ${periodoMMAAAA || ''}`}
      hideConfirm
      cancelText={isDone || isError ? 'Cerrar' : 'Ocultar'}
    >
      <div className="space-y-4">
        {syncJob?.num_ticket && (
          <div className="px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 text-xs font-mono text-slate-700 dark:text-slate-200 flex items-center justify-between">
            <span className="font-bold">N° Ticket SUNAT:</span>
            <span>{syncJob.num_ticket}</span>
          </div>
        )}

        <ul className="space-y-2.5">
          {SYNC_STEPS.map((step, idx) => {
            const completed = isDone || (currentIndex > idx && !isError)
            const active = !isDone && !isError && currentIndex === idx

            return (
              <li key={step.key} className="flex items-center gap-3 text-xs">
                {completed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#01a59c] shrink-0" />
                ) : active ? (
                  <Loader2 className="w-4 h-4 text-[#01a59c] animate-spin shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                )}
                <span
                  className={
                    completed || active
                      ? 'font-bold text-slate-900 dark:text-white'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  {step.label}
                </span>
              </li>
            )
          })}
        </ul>

        {isError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <div>
              <p className="font-bold">No se pudo completar la sincronización</p>
              <p className="mt-0.5 break-words">{syncError || syncJob?.error_mensaje || 'Error inesperado'}</p>
            </div>
          </div>
        )}

        {isDone && (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-center">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Descargados</div>
              <div className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
                {syncJob?.total_descargados ?? 0}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-teal-50/70 dark:bg-teal-950/30">
              <div className="text-[11px] font-bold text-teal-700 dark:text-teal-300">Nuevos</div>
              <div className="text-lg font-black tabular-nums text-teal-700 dark:text-teal-300">
                {syncJob?.ingresados ?? 0}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Actualizados</div>
              <div className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
                {syncJob?.actualizados ?? 0}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
