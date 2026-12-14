import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { usePermission } from '../../../hooks/usePermission.js'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { toast } from '../../../utils/toast.js'

const DENOMINACIONES = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1]
const RESOLUCIONES = [
  { value: 'AJUSTE_ADMIN', label: 'AJUSTE_ADMIN (Aprobado por administración)' },
  { value: 'CARGO_RESPONSABLE', label: 'CARGO_RESPONSABLE (Cargo/descuento al custodio)' }
]

export default function CierreSesionModal({
  isOpen,
  onClose,
  sesion,
  montoValesPendientes = 0,
  puedeVerTotalesProp = null,
  onSuccess,
  variant = 'inline'
}) {
  const { hasPermission } = usePermission()
  const puedeVerTotales =
    puedeVerTotalesProp !== null
      ? Boolean(puedeVerTotalesProp)
      : hasPermission('caja_chica.ver_totales_cierre') || hasPermission('caja_chica.administrar')

  const [conteos, setConteos] = useState({})
  const [modoDirecto, setModoDirecto] = useState(false)
  const [montoDeclaradoManual, setMontoDeclaradoManual] = useState('')
  const [resolucionDiferencia, setResolucionDiferencia] = useState('AJUSTE_ADMIN')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    // R194: Prohibido prellenar saldoTeorico; siempre iniciar en blanco/0
    setConteos({})
    setModoDirecto(false)
    setMontoDeclaradoManual('')
    setResolucionDiferencia('AJUSTE_ADMIN')
    setObservacion('')
  }, [isOpen])

  const arqueosArray = useMemo(
    () =>
      DENOMINACIONES.map((d) => ({
        denominacion: d,
        cantidad: Math.max(0, parseInt(conteos[d] || '0', 10) || 0)
      })).filter((a) => a.cantidad > 0),
    [conteos]
  )

  const totalPorDenominaciones = useMemo(
    () =>
      DENOMINACIONES.reduce((acc, d) => {
        const cant = Math.max(0, parseInt(conteos[d] || '0', 10) || 0)
        return acc + d * cant
      }, 0),
    [conteos]
  )

  if (!sesion) return null

  const saldoTeorico =
    Number(sesion.monto_inicial || 0) +
    Number(sesion.monto_reembolsado || 0) -
    Number(sesion.monto_gastado || 0)
  const valesPend = Number(montoValesPendientes || 0)
  const declaradoNum = modoDirecto ? Number(montoDeclaradoManual || 0) : Number(totalPorDenominaciones.toFixed(2))
  const diferencia = declaradoNum + valesPend - saldoTeorico
  const hayDiferenciaVisible = puedeVerTotales && Math.abs(diferencia) >= 0.01

  const handleConfirm = async () => {
    if (!Number.isFinite(declaradoNum) || declaradoNum < 0) {
      toast.error('Monto inválido', 'El efectivo declarado debe ser mayor o igual a 0.')
      return
    }
    if (hayDiferenciaVisible && !observacion.trim()) {
      toast.error('Justificación requerida', 'Ingrese una observación al existir diferencia entre arqueo y saldo.')
      return
    }

    setIsSubmitting(true)
    const payload = {
      ...(modoDirecto || arqueosArray.length === 0 ? { monto_declarado: declaradoNum } : { arqueos: arqueosArray }),
      metodo_pago_id: '01',
      resolucion_diferencia: resolucionDiferencia,
      observacion: observacion.trim() || null
    }
    const res = await cajaChicaController.cerrarSesion(sesion.id, payload)
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Sesión cerrada', 'Se registró el arqueo físico y cierre de caja chica.')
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
      variant={variant}
      size="xl"
      title="Cerrar y Arquear Sesión de Caja Chica"
      subtitle={`${sesion.caja_nombre || sesion.id.slice(0, 8)} ${!puedeVerTotales ? '· Modo Cierre a Ciegas' : ''}`}
      confirmText="Confirmar Cierre"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        {puedeVerTotales ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono">
            <div>
              <span className="text-slate-400 block">Inicial + Repos.</span>
              <span className="font-bold">S/ {(Number(sesion.monto_inicial || 0) + Number(sesion.monto_reembolsado || 0)).toFixed(2)}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Gastos</span>
              <span className="font-bold text-rose-600">S/ {Number(sesion.monto_gastado || 0).toFixed(2)}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Vales Por Rendir</span>
              <span className="font-bold text-amber-600">S/ {valesPend.toFixed(2)}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Saldo Teórico</span>
              <span className="font-black text-[#01a59c]">S/ {saldoTeorico.toFixed(2)}</span>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 font-semibold">
            Modo Cierre a Ciegas (R194): Cuenta tus billetes y monedas físicos. El sistema conciliará automáticamente al confirmar.
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-700 dark:text-slate-200">Conteo Físico de Efectivo</span>
          <button
            type="button"
            onClick={() => setModoDirecto((v) => !v)}
            className="text-[#01a59c] font-bold hover:underline cursor-pointer"
          >
            {modoDirecto ? 'Usar conteo por billetes/monedas' : 'Ingresar monto total directo'}
          </button>
        </div>

        {modoDirecto ? (
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Efectivo Físico Contado (S/) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={montoDeclaradoManual}
              onChange={(e) => setMontoDeclaradoManual(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-sm"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DENOMINACIONES.map((d) => {
              const cant = Number(conteos[d] || 0)
              return (
                <div key={d} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  <div className="flex justify-between font-mono font-bold text-slate-600 dark:text-slate-300 mb-1">
                    <span>S/ {d.toFixed(2)}</span>
                    <span className="text-[#01a59c]">S/ {(d * cant).toFixed(2)}</span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={conteos[d] ?? ''}
                    onChange={(e) => setConteos((prev) => ({ ...prev, [d]: e.target.value }))}
                    placeholder="0"
                    className="w-full px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-right"
                  />
                </div>
              )
            })}
          </div>
        )}

        <div className="flex flex-wrap justify-between items-center gap-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono font-bold">
          <span>Efectivo Contado: S/ {declaradoNum.toFixed(2)}</span>
          {puedeVerTotales && (
            <span className={Math.abs(diferencia) < 0.01 ? 'text-emerald-600' : 'text-amber-600'}>
              Diferencia (Efectivo + Vales - Sistema): S/ {diferencia.toFixed(2)}
            </span>
          )}
        </div>

        {(hayDiferenciaVisible || !puedeVerTotales) && (
          <SearchableSelect
            label="Tratamiento si existe diferencia (R193)"
            options={RESOLUCIONES}
            value={resolucionDiferencia}
            onChange={(v) => setResolucionDiferencia(v || 'AJUSTE_ADMIN')}
            allowEmpty={false}
          />
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Observación {hayDiferenciaVisible ? '*' : '(opcional)'}
          </label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Nota de cierre o justificación de diferencia..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
