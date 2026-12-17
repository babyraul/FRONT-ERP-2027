import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { toast } from '../../../utils/toast.js'

const inputCls =
  'w-full px-3 py-2 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none'

export default function RecepcionCompraModal({
  isOpen,
  onClose,
  compra,
  almacenes = [],
  onSuccess,
}) {
  const navigate = useNavigate()
  const [almacenId, setAlmacenId] = useState('')
  const [modoProrrateo, setModoProrrateo] = useState('VALOR')
  const [permitirExcedente, setPermitirExcedente] = useState(false)
  const [observacion, setObservacion] = useState('')
  const [cantidades, setCantidades] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const detallesPendientes = (compra?.detalles || []).filter(
    (d) => Number(d.cantidad || 0) > Number(d.cantidad_recibida || 0) || permitirExcedente
  )

  useEffect(() => {
    if (!isOpen || !compra) return
    const principal = almacenes.find((a) => a.es_principal) || almacenes[0]
    setAlmacenId(principal?.id || '')
    setModoProrrateo('VALOR')
    setPermitirExcedente(false)
    setObservacion(`Recepción de Compra ${compra.serie}-${compra.correlativo}`)

    const init = {}
      ; (compra.detalles || []).forEach((d) => {
        const pend = Math.max(0, Number(d.cantidad || 0) - Number(d.cantidad_recibida || 0))
        init[d.id] = pend > 0 ? String(pend) : '0'
      })
    setCantidades(init)
  }, [isOpen, compra, almacenes])

  if (!compra) return null

  const almacenOptions = almacenes.map((a) => ({
    value: a.id,
    label: a.nombre,
    sublabel: a.es_principal ? 'Principal' : a.codigo || '',
  }))

  const prorrateoOptions = [
    { value: 'VALOR', label: 'Por Valor (Subtotal/Total)', sublabel: 'Recomendado' },
    { value: 'CANTIDAD', label: 'Por Cantidad de Unidades' },
  ]

  const handleConfirm = async () => {
    if (!almacenId) {
      toast.warning('Almacén obligatorio', 'Seleccione un almacén destino.')
      return
    }
    const itemsPayload = (compra.detalles || [])
      .map((d) => ({
        compra_detalle_id: d.id,
        cantidad: Number(cantidades[d.id] || 0),
        pendiente: Math.max(0, Number(d.cantidad || 0) - Number(d.cantidad_recibida || 0)),
      }))
      .filter((x) => x.cantidad > 0)

    if (itemsPayload.length === 0) {
      toast.warning('Sin cantidades', 'Ingrese al menos un ítem con cantidad mayor a 0.')
      return
    }
    if (!permitirExcedente) {
      const excedido = itemsPayload.find((x) => x.cantidad > x.pendiente)
      if (excedido) {
        toast.warning('Cantidad excedida', 'Una cantidad supera el saldo pendiente. Active "Permitir excedente" si corresponde.')
        return
      }
    }

    setIsSubmitting(true)
    const res = await comprasController.generarRecepcion(compra.id, {
      id_almacen_destino: almacenId,
      modo_prorrateo: modoProrrateo,
      permitir_excedente: permitirExcedente,
      observacion: observacion.trim() || undefined,
      items: itemsPayload.map(({ compra_detalle_id, cantidad }) => ({ compra_detalle_id, cantidad })),
    })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        'Recepción generada',
        `Se generó el ingreso en almacén (Estado recepción: ${res.data?.estado_recepcion || 'PARCIAL'}).`
      )
      onSuccess?.()
      onClose?.()
      navigate('/movalmacen')
    } else {
      toast.error('Error al recepcionar', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="2xl"
      title="Recepcionar Compra en Almacén"
      subtitle={`Comprobante ${compra.serie}-${compra.correlativo} · ${compra.proveedor_razon_social || ''} (${compra.id_moneda || 'PEN'})`}
      confirmText="Generar Ingreso"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchableSelect
            label="Almacén Destino *"
            options={almacenOptions}
            value={almacenId}
            onChange={(val) => setAlmacenId(val || '')}
            allowEmpty={false}
            placeholder="Seleccionar almacén..."
          />
          <SearchableSelect
            label="Prorrateo de Flete (R73)"
            options={prorrateoOptions}
            value={modoProrrateo}
            onChange={(val) => setModoProrrateo(val || 'VALOR')}
            allowEmpty={false}
          />
        </div>

        <div className="table-container max-h-72 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="table-thead">
              <tr>
                <th className="px-3 py-2.5">Producto / Presentación</th>
                <th className="px-3 py-2.5 text-right">Comprado</th>
                <th className="px-3 py-2.5 text-right">Recibido</th>
                <th className="px-3 py-2.5 text-right">Pendiente</th>
                <th className="px-3 py-2.5 text-right w-32">A Recepcionar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {detallesPendientes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                    Todos los ítems de esta compra ya fueron recepcionados.
                  </td>
                </tr>
              ) : (
                detallesPendientes.map((d) => {
                  const pend = Math.max(0, Number(d.cantidad || 0) - Number(d.cantidad_recibida || 0))
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          {d.producto_nombre || d.descripcion_proveedor || 'Producto'}
                          {d.es_bonificacion && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-bold">
                              BONIF.
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {d.presentacion_nombre || 'Presentación base'}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right ">{Number(d.cantidad || 0)}</td>
                      <td className="px-3 py-2 text-right  text-slate-500">{Number(d.cantidad_recibida || 0)}</td>
                      <td className="px-3 py-2 text-right  font-bold text-[#01a59c]">{pend}</td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={cantidades[d.id] ?? ''}
                          onChange={(e) => setCantidades((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          className={`${inputCls} text-right  py-1.5`}
                        />
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={permitirExcedente}
              onChange={(e) => setPermitirExcedente(e.target.checked)}
              className="accent-[#01a59c]"
            />
            Permitir recepción excedente sobre cantidad comprada (R67)
          </label>
          <span className="text-[11px] text-slate-500">
            El ingreso se creará en estado <strong>Sin procesar</strong> en Movimientos de Almacén.
          </span>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            Observación del ingreso
          </label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            className={inputCls}
            placeholder="Detalle de guía o recepción física..."
          />
        </div>
      </div>
    </Modal>
  )
}
