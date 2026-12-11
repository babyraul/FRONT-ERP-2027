import { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { cuentasPorCobrarController } from '../controllers/cuentasPorCobrarController.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

export default function CobroMasivoModal({ isOpen, onClose, selectedCuentas = [], onSuccess }) {
  const { hasPermission } = usePermission()
  const canCajaTurno = hasPermission('cuecobrar.cobrar_en_caja_turno')

  const [items, setItems] = useState([])
  const [loadingItems, setLoadingItems] = useState(false)
  const [metodos, setMetodos] = useState([])
  const [bancos, setBancos] = useState([])

  const [metodoPagoId, setMetodoPagoId] = useState('1')
  const [destinoFondo, setDestinoFondo] = useState('BANCO')
  const [bancoId, setBancoId] = useState('')
  const [nuevoBancoNombre, setNuevoBancoNombre] = useState('')
  const [nuevoBancoCuenta, setNuevoBancoCuenta] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen || selectedCuentas.length === 0) return

    setMetodoPagoId('1')
    setDestinoFondo(canCajaTurno ? 'CAJA_TURNO' : 'BANCO')
    setBancoId('')
    setNuevoBancoNombre('')
    setNuevoBancoCuenta('')
    setNumeroOperacion('')
    setObservacion('')

    setLoadingItems(true)
    Promise.all([
      ...selectedCuentas.map((c) => cuentasPorCobrarController.obtenerPorId(c.id)),
      tablasFijasService.getTiposMetodoPago(),
      cuentasPorCobrarController.listarBancos()
    ]).then((results) => {
      const bancosRes = results.pop()
      const metodosRes = results.pop()

      if (metodosRes?.success) {
        const contados = (metodosRes.data || []).filter(
          (m) => String(m.id) !== '4' && !String(m.nombre || '').toUpperCase().includes('CREDITO')
        )
        setMetodos(contados)
      }
      if (bancosRes?.success) setBancos(bancosRes.data || [])

      const cuotasPendientes = []
      results.forEach((res) => {
        if (!res?.success || !res.data) return
        const cta = res.data
        ;(cta.detalles || [])
          .filter((d) => d.estado === 'PENDIENTE')
          .forEach((d) => {
            cuotasPendientes.push({
              cuenta_por_cobrar_id: cta.id,
              detalle_id: d.id,
              venta_numero: cta.venta_numero || cta.id.slice(0, 8),
              numero_cuota: d.numero_cuota,
              subcuota: d.subcuota,
              fecha_programada: String(d.fecha_programada || '').slice(0, 10),
              monto: Number(d.monto_visual ?? (Number(d.monto || 0) / 100))
            })
          })
      })
      setItems(cuotasPendientes)
      setLoadingItems(false)
    })
  }, [isOpen, selectedCuentas, canCajaTurno])

  const totalMasivo = items.reduce((acc, it) => acc + Number(it.monto || 0), 0)
  const clienteNombre = selectedCuentas[0]?.cliente_nombre || '-'

  const handleConfirm = async () => {
    if (items.length === 0) {
      toast.error('Sin cuotas pendientes', 'Las cuentas seleccionadas no tienen cuotas pendientes.')
      return
    }
    if (destinoFondo === 'BANCO') {
      if (!bancoId && (!nuevoBancoNombre.trim() || !nuevoBancoCuenta.trim())) {
        toast.error('Banco obligatorio', 'Seleccione un banco o registre uno nuevo.')
        return
      }
      if (!numeroOperacion.trim()) {
        toast.error('N° de Operación obligatorio', 'Ingrese el número de operación o voucher.')
        return
      }
    }
    if (destinoFondo === 'OTRO' && !observacion.trim()) {
      toast.error('Sustento obligatorio', 'Ingrese una observación para destino OTRO.')
      return
    }

    setIsSubmitting(true)
    const res = await cuentasPorCobrarController.cobroMasivo({
      items: items.map((it) => ({
        cuenta_por_cobrar_id: it.cuenta_por_cobrar_id,
        detalle_id: it.detalle_id,
        monto: it.monto
      })),
      metodo_pago_id: metodoPagoId,
      destino_fondo: destinoFondo,
      banco_id: bancoId || null,
      nuevo_banco:
        !bancoId && nuevoBancoNombre.trim() && nuevoBancoCuenta.trim()
          ? { banco: nuevoBancoNombre.trim(), numero_cuenta: nuevoBancoCuenta.trim(), tipo_moneda: 'PEN' }
          : null,
      numero_operacion: numeroOperacion.trim() || null,
      observacion: observacion.trim() || null
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        'Cobro masivo procesado',
        `Se cobraron ${items.length} cuota(s) por S/ ${totalMasivo.toFixed(2)}.`
      )
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error en cobro masivo', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title={`Cobro Masivo · ${clienteNombre}`}
      subtitle={`${selectedCuentas.length} crédito(s) · Total: S/ ${totalMasivo.toFixed(2)}`}
      confirmText="Confirmar Cobro Masivo"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting || loadingItems}
    >
      <div className="space-y-4 text-xs">
        <div className="table-container max-h-44 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="table-thead">
              <tr>
                <th className="p-2 text-left">Comprobante</th>
                <th className="p-2 text-center">Cuota</th>
                <th className="p-2 text-center">Vence</th>
                <th className="p-2 text-right">Monto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loadingItems ? (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-slate-400">Cargando cuotas pendientes...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-4 text-center text-slate-400">No hay cuotas pendientes.</td>
                </tr>
              ) : (
                items.map((it) => (
                  <tr key={it.detalle_id}>
                    <td className="p-2 font-semibold">{it.venta_numero}</td>
                    <td className="p-2 text-center font-mono">#{it.numero_cuota}{it.subcuota ? `.${it.subcuota}` : ''}</td>
                    <td className="p-2 text-center font-mono">{it.fecha_programada}</td>
                    <td className="p-2 text-right font-mono font-bold">S/ {Number(it.monto).toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <option key={m.id} value={m.id}>{m.nombre}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Destino de Fondos *
            </label>
            <select
              value={destinoFondo}
              onChange={(e) => setDestinoFondo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="BANCO">BANCO / Transferencia</option>
              {canCajaTurno && <option value="CAJA_TURNO">CAJA POS (Turno Abierto)</option>}
              <option value="CAJA_CHICA">CAJA CHICA</option>
              <option value="OTRO">OTRO (Con sustento)</option>
            </select>
          </div>
        </div>

        {destinoFondo === 'BANCO' && (
          <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Cuenta Bancaria *
                </label>
                <select
                  value={bancoId}
                  onChange={(e) => setBancoId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">-- Nueva cuenta --</option>
                  {bancos.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.banco} · {b.numero_cuenta} ({b.tipo_moneda})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  N° Operación / Voucher *
                </label>
                <input
                  type="text"
                  value={numeroOperacion}
                  onChange={(e) => setNumeroOperacion(e.target.value)}
                  placeholder="Ej. OP-009812"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>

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
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Observación {destinoFondo === 'OTRO' ? '*' : '(opcional)'}
          </label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Nota del cobro masivo..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
