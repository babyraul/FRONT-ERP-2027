import { useState, useEffect, useMemo, useRef } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { usePermission } from '../../../hooks/usePermission.js'
import { cajaChicaController, createIdempotencyKey } from '../controllers/cajaChicaController.js'
import { toast } from '../../../utils/toast.js'

const DENOMINACIONES_PEN = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1]
const DENOMINACIONES_USD = [100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05, 0.01]

const RESOLUCIONES = [
  { value: 'AJUSTE_ADMIN', label: 'AJUSTE_ADMIN (Aprobado por administración)' },
  { value: 'CARGO_RESPONSABLE', label: 'CARGO_RESPONSABLE (Cargo/descuento al custodio)' }
]

export default function CierreSesionModal({
  isOpen,
  onClose,
  sesion,
  caja = null,
  saldosPorMetodo = [],
  movimientos = [],
  montoValesPendientes = 0,
  valesPendientesCount = 0,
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
  const [declaradosOtros, setDeclaradosOtros] = useState({})
  const [resolucionDiferencia, setResolucionDiferencia] = useState('AJUSTE_ADMIN')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  useEffect(() => {
    if (!isOpen) return
    idempotencyKeyRef.current = createIdempotencyKey()
    // R194: Prohibido prellenar saldoTeorico; siempre iniciar en blanco/0
    setConteos({})
    setModoDirecto(false)
    setMontoDeclaradoManual('')
    setDeclaradosOtros({})
    setResolucionDiferencia('AJUSTE_ADMIN')
    setObservacion('')
  }, [isOpen])

  const monedaCaja = String(caja?.moneda_id || sesion?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const denominaciones = monedaCaja === 'USD' ? DENOMINACIONES_USD : DENOMINACIONES_PEN

  const arqueosArray = useMemo(
    () =>
      denominaciones
        .map((d) => ({
          denominacion: d,
          cantidad: Math.max(0, parseInt(conteos[d] || '0', 10) || 0)
        }))
        .filter((a) => a.cantidad > 0),
    [conteos, denominaciones]
  )

  const totalPorDenominaciones = useMemo(
    () =>
      denominaciones.reduce((acc, d) => {
        const cant = Math.max(0, parseInt(conteos[d] || '0', 10) || 0)
        return acc + d * cant
      }, 0),
    [conteos, denominaciones]
  )

  const metodosNoEfectivoActivos = useMemo(() => {
    const map = new Map()
    for (const s of Array.isArray(saldosPorMetodo) ? saldosPorMetodo : []) {
      const id = ['1', '01'].includes(String(s.metodo_pago_id)) ? '1' : String(s.metodo_pago_id)
      if (id === '1') continue
      if (s.saldo_actual === null || Number(s.saldo_actual || 0) > 0) {
        map.set(id, {
          metodo_pago_id: id,
          metodo_nombre: s.metodo_nombre || id,
          saldo_sistema: s.saldo_actual === null ? null : Number(s.saldo_actual || 0)
        })
      }
    }
    for (const m of Array.isArray(movimientos) ? movimientos : []) {
      if (m.estado === 'ANULADO') continue
      const id = ['1', '01'].includes(String(m.metodo_pago_id || '1')) ? '1' : String(m.metodo_pago_id)
      if (id === '1') continue
      if (!map.has(id)) {
        map.set(id, {
          metodo_pago_id: id,
          metodo_nombre: m.metodo_pago_nombre || id,
          saldo_sistema: puedeVerTotales ? 0 : null
        })
      }
    }
    return Array.from(map.values())
  }, [saldosPorMetodo, movimientos, puedeVerTotales])

  if (!sesion) return null

  const otrosIngresos = Number(sesion.monto_otros_ingresos || 0)
  const saldoTeorico =
    sesion.monto_sistema !== null && sesion.monto_sistema !== undefined
      ? Number(sesion.monto_sistema)
      : Number(sesion.monto_inicial || 0) +
        Number(sesion.monto_reembolsado || 0) +
        otrosIngresos -
        Number(sesion.monto_gastado || 0)

  const efectivoRow = (Array.isArray(saldosPorMetodo) ? saldosPorMetodo : []).find((s) =>
    ['1', '01'].includes(String(s.metodo_pago_id))
  )
  const efectivoSistema =
    puedeVerTotales && efectivoRow && efectivoRow.saldo_actual !== null
      ? Number(efectivoRow.saldo_actual)
      : saldoTeorico

  const valesPend = Number(montoValesPendientes || 0)
  const tieneValesPendientes = Number(valesPendientesCount || 0) > 0 || valesPend > 0
  const declaradoNum = modoDirecto ? Number(montoDeclaradoManual || 0) : Number(totalPorDenominaciones.toFixed(2))
  const diferenciaEfectivo = declaradoNum - efectivoSistema

  const hayDiferenciaOtros =
    puedeVerTotales &&
    metodosNoEfectivoActivos.some((m) => {
      if (m.saldo_sistema === null) return false
      const dec = Number(declaradosOtros[m.metodo_pago_id] || 0)
      return Math.abs(dec - m.saldo_sistema) >= 0.01
    })
  const hayDiferenciaVisible = puedeVerTotales && (Math.abs(diferenciaEfectivo) >= 0.01 || hayDiferenciaOtros)

  const handleConfirm = async () => {
    if (tieneValesPendientes) {
      toast.error(
        'Vales pendientes por rendir',
        'Rinda o anule los vales en estado ENTREGADO antes de cerrar la sesión (R200).'
      )
      return
    }
    if (!Number.isFinite(declaradoNum) || declaradoNum < 0) {
      toast.error('Monto inválido', 'El efectivo declarado debe ser mayor o igual a 0.')
      return
    }
    for (const m of metodosNoEfectivoActivos) {
      const val = Number(declaradosOtros[m.metodo_pago_id] || 0)
      if (!Number.isFinite(val) || val < 0) {
        toast.error('Monto inválido', `El monto declarado para ${m.metodo_nombre} no puede ser negativo.`)
        return
      }
    }
    if (hayDiferenciaVisible && !observacion.trim()) {
      toast.error('Justificación requerida', 'Ingrese una observación al existir diferencia entre arqueo y saldo.')
      return
    }

    setIsSubmitting(true)
    const payload = {
      ...(modoDirecto || arqueosArray.length === 0 ? { monto_declarado: declaradoNum } : { arqueos: arqueosArray }),
      metodo_pago_id: '1',
      totales_metodos: metodosNoEfectivoActivos.map((m) => ({
        metodo_pago_id: m.metodo_pago_id,
        monto_declarado: Number(declaradosOtros[m.metodo_pago_id] || 0)
      })),
      resolucion_diferencia: resolucionDiferencia,
      observacion: observacion.trim() || null
    }
    const res = await cajaChicaController.cerrarSesion(sesion.id, payload, idempotencyKeyRef.current)
    setIsSubmitting(false)

    if (res.success) {
      idempotencyKeyRef.current = createIdempotencyKey()
      toast.success('Sesión cerrada', 'Se registró el arqueo físico, conciliación multi-método y cierre de caja chica.')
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
      subtitle={`${sesion.caja_nombre || sesion.id.slice(0, 8)} (${monedaCaja}) ${!puedeVerTotales ? '· Modo Cierre a Ciegas' : ''}`}
      confirmText="Confirmar Cierre"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        {tieneValesPendientes && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-semibold">
            Cierre bloqueado (R200): Existen {valesPendientesCount || 1} vale(s) provisional(es) en estado ENTREGADO por{' '}
            {simboloMoneda} {valesPend.toFixed(2)}. Debe rendirlos o anularlos en la pestaña Vales antes de cerrar el turno.
          </div>
        )}

        {puedeVerTotales ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono">
            <div>
              <span className="text-slate-400 block">Inicial + Entradas</span>
              <span className="font-bold">
                {simboloMoneda} {(Number(sesion.monto_inicial || 0) + Number(sesion.monto_reembolsado || 0) + otrosIngresos).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Gastos</span>
              <span className="font-bold text-rose-600">
                {simboloMoneda} {Number(sesion.monto_gastado || 0).toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Efectivo Esperado</span>
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {simboloMoneda} {efectivoSistema.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Saldo Teórico Total</span>
              <span className="font-black text-[#01a59c]">
                {simboloMoneda} {saldoTeorico.toFixed(2)}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 font-semibold">
            Modo Cierre a Ciegas (R194): Cuenta tus billetes/monedas físicos y declara los saldos digitales. El sistema conciliará automáticamente al confirmar.
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-700 dark:text-slate-200">Conteo Físico de Efectivo ({monedaCaja})</span>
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
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Efectivo Físico Contado ({simboloMoneda}) *
            </label>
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
            {denominaciones.map((d) => {
              const cant = Number(conteos[d] || 0)
              return (
                <div key={d} className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                  <div className="flex justify-between font-mono font-bold text-slate-600 dark:text-slate-300 mb-1">
                    <span>
                      {simboloMoneda} {d.toFixed(2)}
                    </span>
                    <span className="text-[#01a59c]">
                      {simboloMoneda} {(d * cant).toFixed(2)}
                    </span>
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
          <span>
            Efectivo Contado: {simboloMoneda} {declaradoNum.toFixed(2)}
          </span>
          {puedeVerTotales && (
            <span className={Math.abs(diferenciaEfectivo) < 0.01 ? 'text-emerald-600' : 'text-amber-600'}>
              Diferencia Efectivo: {simboloMoneda} {diferenciaEfectivo.toFixed(2)}
            </span>
          )}
        </div>

        {metodosNoEfectivoActivos.length > 0 && (
          <div className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40">
            <span className="font-bold text-slate-700 dark:text-slate-200 block">
              Conciliación de Medios Digitales / Bancarios (R190)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {metodosNoEfectivoActivos.map((m) => {
                const decVal = Number(declaradosOtros[m.metodo_pago_id] || 0)
                const diff = m.saldo_sistema !== null ? decVal - m.saldo_sistema : null
                return (
                  <div key={m.metodo_pago_id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span>{m.metodo_nombre}</span>
                      {puedeVerTotales && m.saldo_sistema !== null && (
                        <span className="font-mono text-[11px] text-slate-500">
                          Esperado: {simboloMoneda} {m.saldo_sistema.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={declaradosOtros[m.metodo_pago_id] ?? ''}
                      onChange={(e) =>
                        setDeclaradosOtros((prev) => ({ ...prev, [m.metodo_pago_id]: e.target.value }))
                      }
                      placeholder="0.00"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold text-right"
                    />
                    {puedeVerTotales && diff !== null && (
                      <div className={`text-right font-mono text-[11px] font-bold ${Math.abs(diff) < 0.01 ? 'text-emerald-600' : 'text-amber-600'}`}>
                        Dif: {simboloMoneda} {diff.toFixed(2)}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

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
