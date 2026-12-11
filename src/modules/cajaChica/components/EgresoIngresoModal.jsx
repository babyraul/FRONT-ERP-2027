import { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { toast } from '../../../utils/toast.js'

export default function EgresoIngresoModal({ isOpen, onClose, sesion, modo = 'EGRESO', onSuccess }) {
  const isEgreso = modo === 'EGRESO'
  const [metodos, setMetodos] = useState([])
  const [total, setTotal] = useState('')
  const [concepto, setConcepto] = useState('')
  const [metodoPagoId, setMetodoPagoId] = useState('1')
  const [tipoComprobanteId, setTipoComprobanteId] = useState('')
  const [serie, setSerie] = useState('')
  const [correlativo, setCorrelativo] = useState('')
  const [proveedorNombre, setProveedorNombre] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setTotal('')
    setConcepto('')
    setMetodoPagoId('1')
    setTipoComprobanteId('')
    setSerie('')
    setCorrelativo('')
    setProveedorNombre('')
    setNumeroOperacion('')
    setObservacion('')
    tablasFijasService.getTiposMetodoPago().then((res) => {
      if (res.success) setMetodos(res.data || [])
    })
  }, [isOpen])

  if (!sesion) return null

  const handleConfirm = async () => {
    const montoNum = Number(total || 0)
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      toast.error('Monto inválido', 'El importe debe ser mayor a S/ 0.00.')
      return
    }
    if (!concepto.trim()) {
      toast.error('Concepto obligatorio', 'Ingrese el motivo o concepto del movimiento.')
      return
    }

    setIsSubmitting(true)
    const res = isEgreso
      ? await cajaChicaController.registrarEgreso(sesion.id, {
          total: montoNum,
          concepto: concepto.trim(),
          metodo_pago_id: metodoPagoId,
          tipo_comprobante_id: tipoComprobanteId || null,
          serie: serie.trim() || null,
          correlativo: correlativo.trim() || null,
          proveedor_nombre: proveedorNombre.trim() || null,
          observacion: observacion.trim() || null
        })
      : await cajaChicaController.registrarIngreso(sesion.id, {
          tipo_movimiento: 'REEMBOLSO',
          total: montoNum,
          concepto: concepto.trim(),
          metodo_pago_id: metodoPagoId,
          numero_operacion: numeroOperacion.trim() || null,
          observacion: observacion.trim() || null
        })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(isEgreso ? 'Gasto registrado' : 'Reposición registrada', `Movimiento por S/ ${montoNum.toFixed(2)} guardado.`)
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al registrar movimiento', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title={isEgreso ? 'Registrar Gasto / Egreso' : 'Registrar Reposición / Ingreso'}
      subtitle={`Sesión: ${sesion.caja_nombre || sesion.id.slice(0, 8)}`}
      confirmText={isEgreso ? 'Registrar Gasto' : 'Registrar Reposición'}
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Monto (S/) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-sm"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Método de Pago</label>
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
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Concepto *</label>
          <input
            type="text"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder={isEgreso ? 'Ej. Compra de bolsas y útiles de limpieza' : 'Ej. Reposición semanal de fondo fijo'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>

        {isEgreso ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Tipo Comprobante</label>
              <select
                value={tipoComprobanteId}
                onChange={(e) => setTipoComprobanteId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">Sin comprobante</option>
                <option value="01">01 - Factura</option>
                <option value="03">03 - Boleta</option>
                <option value="00">00 - Recibo / Ticket</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Serie</label>
              <input
                type="text"
                value={serie}
                onChange={(e) => setSerie(e.target.value)}
                placeholder="F001"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Correlativo</label>
              <input
                type="text"
                value={correlativo}
                onChange={(e) => setCorrelativo(e.target.value)}
                placeholder="000123"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">N° Operación / Referencia</label>
            <input
              type="text"
              value={numeroOperacion}
              onChange={(e) => setNumeroOperacion(e.target.value)}
              placeholder="Ej. OP-12345"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </div>
        )}

        {isEgreso && (
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Proveedor (opcional)</label>
            <input
              type="text"
              value={proveedorNombre}
              onChange={(e) => setProveedorNombre(e.target.value)}
              placeholder="Nombre o razón social"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observación (opcional)</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Detalle adicional..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
