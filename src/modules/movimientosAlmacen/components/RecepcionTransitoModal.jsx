import { useEffect, useMemo, useRef, useState } from 'react'
import { ExclamationTriangleIcon, ShieldCheckIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import { toast } from '../../../utils/toast'
import { useAuthStore } from '../../../store/useAuthStore'
import { movalmacenController } from '../controllers/movalmacen'

const fieldCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none transition-all text-sm font-medium dark:text-white placeholder:text-slate-400'

/**
 * Modal de Recepción de Transferencia en Tránsito (R125, R139).
 * Permite confirmar cantidades recibidas, registrar mermas/faltantes con motivo obligatorio
 * y valida control Maker-Checker en UI.
 */
export default function RecepcionTransitoModal({ isOpen, onClose, movimientoId, onSuccess }) {
  const user = useAuthStore((s) => s.user)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [movimiento, setMovimiento] = useState(null)
  const [items, setItems] = useState([])
  const [motivoFaltante, setMotivoFaltante] = useState('')
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!isOpen || !movimientoId) return
    let active = true
    const load = async () => {
      setLoading(true)
      setMotivoFaltante('')
      const res = await movalmacenController.getById(movimientoId)
      if (!active) return
      setLoading(false)
      if (!res.success) {
        toast.error('Error', res.message)
        onCloseRef.current?.()
        return
      }
      setMovimiento(res.data?.movimiento || null)
      setItems(
        (res.data?.detalles || []).map((d) => ({
          ...d,
          cantidad_recibida: Number(d.cantidad || 0)
        }))
      )
    }
    load()
    return () => {
      active = false
    }
  }, [isOpen, movimientoId])

  const esMismoUsuario = Boolean(
    movimiento && user && !user.es_super_admin && movimiento.id_usuario && movimiento.id_usuario === user.id
  )

  const resumenFaltantes = useMemo(() => {
    let totalFaltante = 0
    for (const it of items) {
      const desp = Number(it.cantidad || 0)
      const rec = Number(it.cantidad_recibida ?? 0)
      if (rec < desp) totalFaltante += desp - rec
    }
    return {
      tieneFaltantes: totalFaltante > 0,
      totalFaltante
    }
  }, [items])

  const handleChangeRecibida = (detId, rawValue, maxCant) => {
    const val = rawValue === '' ? '' : Math.max(0, Math.min(Number(maxCant || 0), Number(rawValue)))
    setItems((prev) => prev.map((it) => (it.id === detId ? { ...it, cantidad_recibida: val } : it)))
  }

  const handleConfirmar = async () => {
    if (saving || esMismoUsuario) return
    for (const it of items) {
      const rec = Number(it.cantidad_recibida)
      const desp = Number(it.cantidad || 0)
      if (!Number.isFinite(rec) || rec < 0 || rec > desp) {
        return toast.error(
          'Cantidad inválida',
          `La cantidad recibida de ${it.producto_nombre || 'ítem'} debe estar entre 0 y ${desp}.`
        )
      }
    }
    if (resumenFaltantes.tieneFaltantes && !motivoFaltante.trim()) {
      return toast.error(
        'Motivo obligatorio (R139)',
        'Debe ingresar el motivo del faltante o diferencia en tránsito.'
      )
    }

    setSaving(true)
    const res = await movalmacenController.recepcionar(movimientoId, {
      items: items.map((it) => ({
        detalle_id: it.id,
        cantidad_recibida: Number(it.cantidad_recibida || 0)
      })),
      motivo_faltante: resumenFaltantes.tieneFaltantes ? motivoFaltante.trim() : null
    })
    setSaving(false)
    if (!res.success) return toast.error('Error al recepcionar', res.message)

    toast.success('Recepción confirmada', 'El stock ha sido ingresado al almacén destino.')
    onSuccess?.()
    onClose?.()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="3xl"
      title={`Recepcionar Transferencia ${movimiento?.numero || ''}`}
      subtitle="Verifica físicamente la mercadería recibida en destino antes de incorporarla al inventario."
      confirmText="Confirmar Recepción"
      hideConfirm={loading || esMismoUsuario || items.length === 0}
      isProcessing={saving}
      onConfirm={handleConfirmar}
    >
      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">Cargando detalle de la transferencia...</div>
      ) : (
        <div className="space-y-4 text-xs">
          {movimiento && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70">
              <div>
                <span className="text-slate-500 block font-semibold">Código</span>
                <span className=" font-bold text-slate-800 dark:text-white">{movimiento.numero}</span>
              </div>
              <div>
                <span className="text-slate-500 block font-semibold">Almacén Origen</span>
                <span className="font-bold text-slate-800 dark:text-white">{movimiento.almacen_origen_nombre || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500 block font-semibold">Almacén Destino</span>
                <span className="font-bold text-[#01a59c]">{movimiento.almacen_destino_nombre || movimiento.almacen_nombre || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500 block font-semibold">Fecha Despacho</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {String(movimiento.fecha_movimiento || '').slice(0, 10) || '-'}
                </span>
              </div>
            </div>
          )}

          {esMismoUsuario && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300">
              <ShieldCheckIcon className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Control Maker-Checker (R139)</p>
                <p>El usuario que despachó la transferencia no puede recepcionarla. Otro usuario de la sucursal destino debe confirmar la recepción.</p>
              </div>
            </div>
          )}

          <div className="table-container max-h-[42vh] overflow-auto">
            <table className="w-full text-xs">
              <thead className="table-thead">
                <tr>
                  <th className="px-3 py-2.5 text-left">Producto / Presentación</th>
                  <th className="px-3 py-2.5 text-left">Lote / Vencimiento</th>
                  <th className="px-3 py-2.5 text-right">Despachado</th>
                  <th className="px-3 py-2.5 text-right">Cant. Recibida</th>
                  <th className="px-3 py-2.5 text-right">Faltante</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {items.map((it) => {
                  const desp = Number(it.cantidad || 0)
                  const rec = Number(it.cantidad_recibida === '' ? 0 : (it.cantidad_recibida ?? desp))
                  const faltante = Math.max(0, desp - rec)
                  return (
                    <tr
                      key={it.id}
                      className="odd:bg-white/70 even:bg-slate-50/80 dark:odd:bg-slate-900/40 dark:even:bg-slate-800/40"
                    >
                      <td className="px-3 py-2.5">
                        <span className="font-bold text-slate-800 dark:text-white block">{it.producto_nombre}</span>
                        {it.presentacion_nombre && (
                          <span className="text-[11px] font-semibold text-[#01a59c] dark:text-teal-400">
                            {it.presentacion_nombre}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5  text-slate-600 dark:text-slate-300">
                        {it.codigo_lote || '-'}
                        {it.fecha_vencimiento ? ` · ${String(it.fecha_vencimiento).slice(0, 10)}` : ''}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-200">
                        {desp.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          type="number"
                          aria-label={`Cant. Recibida ${it.producto_nombre || ''}`}
                          min={0}
                          max={desp}
                          step="0.01"
                          disabled={esMismoUsuario || saving}
                          value={it.cantidad_recibida ?? ''}
                          onChange={(e) => handleChangeRecibida(it.id, e.target.value, desp)}
                          className="w-24 px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-right font-semibold"
                        />
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-bold ${faltante > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
                          }`}
                      >
                        {faltante.toFixed(2)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {resumenFaltantes.tieneFaltantes && (
            <div className="space-y-2 p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold">
                <ExclamationTriangleIcon className="h-4 w-4 shrink-0" />
                <span>
                  Se detectó un faltante total de {resumenFaltantes.totalFaltante.toFixed(2)} unidades respecto al despacho.
                </span>
              </div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Motivo del faltante / diferencia en tránsito *
              </label>
              <textarea
                rows={2}
                placeholder="Ej. 2 unidades dañadas en transporte, diferencia verificada con guía..."
                value={motivoFaltante}
                onChange={(e) => setMotivoFaltante(e.target.value)}
                className={fieldCls}
              />
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
