import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { cuentasPorPagarController } from '../controllers/cuentasPorPagarController.js'
import { cajaChicaController } from '../../cajaChica/controllers/cajaChicaController.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

export default function PagarCuotaModal({
  isOpen,
  onClose,
  cuenta,
  detalle,
  onSuccess
}) {
  const { hasPermission } = usePermission()
  const canCajaTurno = hasPermission('cuepagar.pagar_desde_caja_turno')

  const [metodos, setMetodos] = useState([])
  const [bancos, setBancos] = useState([])
  const [cajasChicasAbiertas, setCajasChicasAbiertas] = useState([])

  const [monto, setMonto] = useState('')
  const [metodoPagoId, setMetodoPagoId] = useState('1')
  const [origenFondo, setOrigenFondo] = useState('BANCO')
  const [cajaChicaId, setCajaChicaId] = useState('')
  const [bancoId, setBancoId] = useState('')
  const [nuevoBancoNombre, setNuevoBancoNombre] = useState('')
  const [nuevoBancoCuenta, setNuevoBancoCuenta] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [nuevaFechaProgramada, setNuevaFechaProgramada] = useState('')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const saldoCuota = Number(detalle?.monto_visual ?? (Number(detalle?.monto || 0) / 100))

  useEffect(() => {
    if (!isOpen || !detalle) return
    setMonto(saldoCuota.toFixed(2))
    setMetodoPagoId('1')
    setOrigenFondo(canCajaTurno ? 'CAJA_TURNO' : 'BANCO')
    setCajaChicaId('')
    setBancoId('')
    setNuevoBancoNombre('')
    setNuevoBancoCuenta('')
    setNumeroOperacion('')
    setNuevaFechaProgramada(String(detalle.fecha_programada || '').slice(0, 10))
    setObservacion('')

    tablasFijasService.getTiposMetodoPago().then((res) => {
      if (res.success) {
        const contados = (res.data || []).filter(
          (m) => String(m.id) !== '4' && !String(m.nombre || '').toUpperCase().includes('CREDITO')
        )
        setMetodos(contados)
      }
    })
    cuentasPorPagarController.listarBancos().then((res) => {
      if (res.success) setBancos(res.data || [])
    })
    cajaChicaController.listarCajas({ solo_activas: true }).then((res) => {
      if (res.success) {
        const abiertas = (res.data || []).filter((c) => Boolean(c.sesion_abierta))
        setCajasChicasAbiertas(abiertas)
        if (abiertas.length === 1) setCajaChicaId(abiertas[0].id)
      }
    })
  }, [isOpen, detalle, canCajaTurno, saldoCuota])

  const cajasChicasOptions = useMemo(
    () =>
      cajasChicasAbiertas.map((c) => ({
        value: c.id,
        label: `${c.identificador_caja || ''} · ${c.nombre}`,
        sublabel: `Saldo S/ ${Number(c.monto_actual || 0).toFixed(2)}`
      })),
    [cajasChicasAbiertas]
  )

  if (!detalle) return null

  const montoNum = Number(monto || 0)
  const esAbonoParcial = montoNum > 0 && montoNum < saldoCuota

  const handleConfirm = async () => {
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      toast.error('Monto inválido', 'El monto a pagar debe ser mayor a S/ 0.00.')
      return
    }
    if (montoNum > saldoCuota) {
      toast.error('Monto excedido', 'El pago no puede superar el saldo pendiente de la cuota.')
      return
    }
    if (origenFondo === 'BANCO') {
      if (!bancoId && (!nuevoBancoNombre.trim() || !nuevoBancoCuenta.trim())) {
        toast.error('Banco obligatorio', 'Seleccione un banco o registre uno nuevo.')
        return
      }
      if (!numeroOperacion.trim()) {
        toast.error('N° de Operación obligatorio', 'Ingrese el número de operación o voucher.')
        return
      }
    }
    if (origenFondo === 'CAJA_CHICA' && !cajaChicaId) {
      toast.error('Caja Chica requerida', 'Seleccione una caja chica con sesión ABIERTA (R191).')
      return
    }
    if (origenFondo === 'OTRO' && !observacion.trim()) {
      toast.error('Sustento obligatorio', 'Ingrese una observación para origen OTRO.')
      return
    }

    setIsSubmitting(true)
    const res = await cuentasPorPagarController.pagarCuota(cuenta.id, detalle.id, {
      monto: montoNum,
      metodo_pago_id: metodoPagoId,
      origen_fondo: origenFondo,
      caja_chica_id: origenFondo === 'CAJA_CHICA' ? cajaChicaId : null,
      banco_id: bancoId || null,
      nuevo_banco:
        !bancoId && nuevoBancoNombre.trim() && nuevoBancoCuenta.trim()
          ? { banco: nuevoBancoNombre.trim(), numero_cuenta: nuevoBancoCuenta.trim(), tipo_moneda: cuenta?.id_moneda || 'PEN' }
          : null,
      numero_operacion: numeroOperacion.trim() || null,
      nueva_fecha_programada: esAbonoParcial ? nuevaFechaProgramada : null,
      observacion: observacion.trim() || null
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        esAbonoParcial ? 'Abono parcial registrado' : 'Cuota pagada',
        `Se registró el pago de S/ ${montoNum.toFixed(2)} correctamente.`
      )
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al pagar cuota', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title={`Pagar Cuota #${detalle.numero_cuota}${detalle.subcuota ? `.${detalle.subcuota}` : ''}`}
      subtitle={`Saldo cuota: S/ ${saldoCuota.toFixed(2)} · Programada: ${String(detalle.fecha_programada || '').slice(0, 10)}`}
      confirmText="Confirmar Pago"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Monto a Pagar (S/) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={saldoCuota}
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900  font-bold text-sm"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Método de Pago *
            </label>
            <select
              value={metodoPagoId}
              onChange={(e) => setMetodoPagoId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {metodos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {esAbonoParcial && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
            <p className="font-bold text-amber-800 dark:text-amber-300">
              Abono parcial detectado: se generará una cuota remanente por S/ {(saldoCuota - montoNum).toFixed(2)}.
            </p>
            <div>
              <label className="block font-semibold text-amber-900 dark:text-amber-200 mb-1">
                Nueva fecha programada para el saldo remanente:
              </label>
              <input
                type="date"
                value={nuevaFechaProgramada}
                onChange={(e) => setNuevaFechaProgramada(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 "
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Origen de Fondos *
            </label>
            <select
              value={origenFondo}
              onChange={(e) => setOrigenFondo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="BANCO">BANCO / Transferencia</option>
              {canCajaTurno && <option value="CAJA_TURNO">CAJA POS (Turno Abierto)</option>}
              <option value="CAJA_CHICA">CAJA CHICA</option>
              <option value="OTRO">OTRO (Con sustento)</option>
            </select>
          </div>

          {origenFondo === 'CAJA_CHICA' && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
              <SearchableSelect
                label="Caja Chica (Sesión Abierta) *"
                options={cajasChicasOptions}
                value={cajaChicaId}
                onChange={setCajaChicaId}
                placeholder={cajasChicasOptions.length ? 'Seleccione caja chica...' : 'Sin sesiones abiertas'}
                allowEmpty={false}
              />
              {cajasChicasOptions.length === 0 && (
                <p className="text-[11px] text-rose-600 font-semibold">
                  No hay sesiones ABIERTAS de Caja Chica en esta sucursal. Aperture una en /caja-chica.
                </p>
              )}
            </div>
          )}

          {origenFondo === 'BANCO' && (
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                N° Operación / Voucher *
              </label>
              <input
                type="text"
                value={numeroOperacion}
                onChange={(e) => setNumeroOperacion(e.target.value)}
                placeholder="Ej. OP-009812"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 "
              />
            </div>
          )}
        </div>

        {origenFondo === 'CAJA_CHICA' && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
            <SearchableSelect
              label="Caja Chica (Sesión Abierta) *"
              options={cajasChicasOptions}
              value={cajaChicaId}
              onChange={setCajaChicaId}
              placeholder={cajasChicasOptions.length ? 'Seleccione caja chica...' : 'Sin sesiones abiertas'}
              allowEmpty={false}
            />
            {cajasChicasOptions.length === 0 && (
              <p className="text-[11px] text-rose-600 font-semibold">
                No hay sesiones ABIERTAS de Caja Chica en esta sucursal. Aperture una en /caja-chica.
              </p>
            )}
          </div>
        )}

        {origenFondo === 'BANCO' && (
          <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Cuenta Bancaria *
            </label>
            <select
              value={bancoId}
              onChange={(e) => setBancoId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">-- Registrar nueva cuenta abajo --</option>
              {bancos.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.banco} · {b.numero_cuenta} ({b.tipo_moneda})
                </option>
              ))}
            </select>

            {!bancoId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <input
                  type="text"
                  value={nuevoBancoNombre}
                  onChange={(e) => setNuevoBancoNombre(e.target.value)}
                  placeholder="Nombre Banco (Ej. BCP)"
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={nuevoBancoCuenta}
                  onChange={(e) => setNuevoBancoCuenta(e.target.value)}
                  placeholder="N° de Cuenta"
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 "
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Observación {origenFondo === 'OTRO' ? '*' : '(opcional)'}
          </label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Nota del pago..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
