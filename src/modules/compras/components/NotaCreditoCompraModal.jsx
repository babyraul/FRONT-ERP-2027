import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { calcularTotalesVenta, getFechaLimaIso } from '../../../utils/Operaciones.js'
import { toast } from '../../../utils/toast.js'

const inputCls =
  'w-full px-3 py-2 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none'

export default function NotaCreditoCompraModal({ isOpen, onClose, compra, onSuccess }) {
  const [serie, setSerie] = useState('')
  const [correlativo, setCorrelativo] = useState('')
  const [fechaEmision, setFechaEmision] = useState(getFechaLimaIso())
  const [motivo, setMotivo] = useState('')
  const [items, setItems] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen || !compra) return
    setSerie(compra.serie?.startsWith('B') ? 'BC01' : 'FC01')
    setCorrelativo('')
    setFechaEmision(getFechaLimaIso())
    setMotivo('')
    setItems(
      (compra.detalles || [])
        .filter((d) => !d.es_bonificacion)
        .map((d) => ({
          id: d.id,
          producto_id: d.producto_id,
          presentacion_id: d.presentacion_id,
          nombre: d.producto_nombre || d.descripcion_proveedor || 'Producto',
          presentacion: d.presentacion_nombre || '',
          tipo_afectacion_igv_id: d.tipo_afectacion_igv_id || '10',
          cantidadMax: Number(d.cantidad || 0),
          cantidad: Number(d.cantidad || 0),
          precio_unitario: Number(d.precio_unitario || 0),
          incluir: true,
        }))
    )
  }, [isOpen, compra])

  const itemsActivos = useMemo(
    () => items.filter((i) => i.incluir && Number(i.cantidad) > 0),
    [items]
  )

  const totales = useMemo(
    () =>
      calcularTotalesVenta(
        itemsActivos.map((i) => ({
          cantidad: Number(i.cantidad),
          precio_unitario: Number(i.precio_unitario),
          tipo_afectacion_igv: i.tipo_afectacion_igv_id || '10',
        }))
      ),
    [itemsActivos]
  )

  if (!compra) return null

  const saldoCxp = Number(compra.cuenta_por_pagar?.saldo_pendiente ?? compra.total ?? 0)
  const excedeSaldo = compra.cuenta_por_pagar && totales.total > saldoCxp

  const handleConfirm = async () => {
    if (!serie.trim() || !correlativo.trim()) {
      toast.warning('Documento obligatorio', 'Ingrese serie y correlativo de la Nota de Crédito.')
      return
    }
    if (itemsActivos.length === 0) {
      toast.warning('Sin ítems', 'Seleccione al menos un ítem con cantidad mayor a 0.')
      return
    }
    if (excedeSaldo) {
      toast.error(
        'Excede saldo pendiente (R80)',
        `El total de la NC (${totales.total.toFixed(2)}) supera el saldo pendiente en CxP (${saldoCxp.toFixed(2)}).`
      )
      return
    }

    setIsSubmitting(true)
    const res = await comprasController.registrarNotaCredito(compra.id, {
      serie: serie.trim().toUpperCase(),
      correlativo: correlativo.trim(),
      fecha_emision: fechaEmision,
      motivo: motivo.trim() || `Nota de Crédito sobre ${compra.serie}-${compra.correlativo}`,
      items: itemsActivos.map((i) => ({
        producto_id: i.producto_id,
        presentacion_id: i.presentacion_id,
        tipo_afectacion_igv_id: i.tipo_afectacion_igv_id,
        cantidad: Number(i.cantidad),
        precio_unitario: Number(i.precio_unitario),
      })),
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success('Nota de Crédito registrada', 'Se aplicó la reducción en Cuentas por Pagar.')
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('Error al registrar NC', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="2xl"
      title="Registrar Nota de Crédito de Compra (07)"
      subtitle={`Referencia: ${compra.serie}-${compra.correlativo} · Saldo pendiente CxP: ${compra.id_moneda || 'PEN'} ${saldoCxp.toFixed(2)}`}
      confirmText="Aplicar Nota de Crédito"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Serie NC *</label>
            <input
              type="text"
              value={serie}
              onChange={(e) => setSerie(e.target.value.toUpperCase())}
              className={inputCls}
              placeholder="FC01"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Correlativo NC *</label>
            <input
              type="text"
              value={correlativo}
              onChange={(e) => setCorrelativo(e.target.value)}
              className={inputCls}
              placeholder="0000123"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Fecha Emisión *</label>
            <input
              type="date"
              value={fechaEmision}
              onChange={(e) => setFechaEmision(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="table-container max-h-64 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="table-thead">
              <tr>
                <th className="px-3 py-2 w-10 text-center">Inc.</th>
                <th className="px-3 py-2">Producto</th>
                <th className="px-3 py-2 text-right w-28">Cantidad</th>
                <th className="px-3 py-2 text-right w-28">P. Unit.</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((it, idx) => (
                <tr key={it.id || idx}>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={it.incluir}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, incluir: e.target.checked } : row))
                        )
                      }
                      className="accent-[#01a59c]"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-slate-800 dark:text-slate-100">{it.nombre}</div>
                    {it.presentacion && <div className="text-[11px] text-slate-500">{it.presentacion}</div>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={!it.incluir}
                      value={it.cantidad}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, cantidad: e.target.value } : row))
                        )
                      }
                      className={`${inputCls} text-right font-mono py-1`}
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={!it.incluir}
                      value={it.precio_unitario}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, precio_unitario: e.target.value } : row))
                        )
                      }
                      className={`${inputCls} text-right font-mono py-1`}
                    />
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold">
                    {(it.incluir ? Number(it.cantidad || 0) * Number(it.precio_unitario || 0) : 0).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            Total Nota de Crédito (IGV: {totales.igv.toFixed(2)})
          </span>
          <span className={`text-sm font-black font-mono ${excedeSaldo ? 'text-rose-600' : 'text-[#01a59c]'}`}>
            {compra.id_moneda || 'PEN'} {totales.total.toFixed(2)}
          </span>
        </div>

        {excedeSaldo && (
          <p className="text-xs font-semibold text-rose-600">
            El monto excede el saldo pendiente en Cuentas por Pagar ({saldoCxp.toFixed(2)}). Ajuste las cantidades o importes (R80).
          </p>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            Motivo / Sustento
          </label>
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            className={inputCls}
            placeholder="Ej: Devolución parcial de mercadería o descuento por pronto pago"
          />
        </div>
      </div>
    </Modal>
  )
}
