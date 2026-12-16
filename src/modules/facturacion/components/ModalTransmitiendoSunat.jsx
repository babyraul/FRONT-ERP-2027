import { createPortal } from 'react-dom'
import { PaperAirplaneIcon, CheckCircleIcon } from '@heroicons/react/24/outline'

const STEPS = [
  '1. Construyendo Payload JSON',
  '2. Generando XML y Firma OSE',
  '3. Enviando a OSE / SUNAT',
  '4. Respuesta SUNAT: ACEPTADO'
]

export default function ModalTransmitiendoSunat({
  isOpen,
  mode = 'individual',
  step = 0,
  current = 0,
  total = 1,
  currentLabel = ''
}) {
  if (!isOpen) return null

  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0

  return createPortal(
    <div className="fixed bottom-5 right-5 z-[9999] w-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl p-4 space-y-3">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400">
          <PaperAirplaneIcon className="h-4 w-4 animate-pulse" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
            {mode === 'bulk' ? 'Envío Masivo SUNAT / OSE' : 'Transmitiendo a SUNAT / OSE'}
          </p>
          {currentLabel && (
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {currentLabel}
            </p>
          )}
        </div>
      </div>

      {mode === 'bulk' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span>{current}/{total} · {currentLabel}</span>
            <span>{pct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Puedes seguir navegando mientras se completan los envíos.
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {STEPS.map((label, idx) => {
            const done = step > idx || (step === 3 && idx === 3)
            const active = step === idx && step < 3
            return (
              <div
                key={label}
                className={`flex items-center gap-2 text-[11px] px-2 py-1 rounded-lg transition-colors ${
                  done
                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold'
                    : active
                      ? 'text-sky-700 dark:text-sky-300 bg-sky-50/80 dark:bg-sky-950/30 font-semibold'
                      : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {done ? (
                  <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                ) : (
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      active ? 'bg-sky-500 animate-ping' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  />
                )}
                <span className="truncate">{label}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>,
    document.body
  )
}
