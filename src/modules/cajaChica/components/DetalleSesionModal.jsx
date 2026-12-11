import { useState, useEffect, useCallback } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import EgresoIngresoModal from './EgresoIngresoModal.jsx'
import CierreSesionModal from './CierreSesionModal.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

export default function DetalleSesionModal({ isOpen, onClose, sesionId, onRefreshList }) {
  const { hasPermission } = usePermission()
  const canGastar = hasPermission('caja_chica.gastar') || hasPermission('caja-chica.crear')
  const canReembolsar = hasPermission('caja_chica.reembolsar') || hasPermission('caja-chica.crear')
  const canCerrar = hasPermission('caja_chica.cerrar') || hasPermission('caja-chica.crear')
  const canAnular = hasPermission('caja_chica.anular') || hasPermission('caja-chica.crear')

  const [detalle, setDetalle] = useState(null)
  const [loading, setLoading] = useState(false)
  const [movModalModo, setMovModalModo] = useState(null)
  const [isCierreOpen, setIsCierreOpen] = useState(false)
  const [anularTarget, setAnularTarget] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [anulando, setAnulando] = useState(false)

  const loadDetalle = useCallback(async () => {
    if (!sesionId) return
    setLoading(true)
    const res = await cajaChicaController.obtenerDetalleSesion(sesionId)
    if (res.success) setDetalle(res.data)
    else toast.error('Error al cargar sesión', res.message)
    setLoading(false)
  }, [sesionId])

  useEffect(() => {
    if (isOpen && sesionId) loadDetalle()
  }, [isOpen, sesionId, loadDetalle])

  const handleConfirmAnular = async () => {
    if (!anularTarget || !motivoAnulacion.trim()) {
      toast.error('Motivo requerido', 'Ingrese el motivo de anulación.')
      return
    }
    setAnulando(true)
    const res = await cajaChicaController.anularMovimiento(anularTarget.id, {
      motivo: motivoAnulacion.trim()
    })
    setAnulando(false)
    if (res.success) {
      toast.success('Movimiento anulado', 'Los saldos de la sesión fueron recalculados.')
      setAnularTarget(null)
      setMotivoAnulacion('')
      await loadDetalle()
      onRefreshList?.()
    } else {
      toast.error('Error al anular', res.message)
    }
  }

  const sesion = detalle?.sesion
  const movimientos = detalle?.movimientos || []
  const estaAbierta = sesion?.estado === 'ABIERTA'
  const saldoActual = sesion
    ? Number(sesion.monto_inicial || 0) + Number(sesion.monto_reembolsado || 0) - Number(sesion.monto_gastado || 0)
    : 0

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        variant="inline"
        size="3xl"
        title={sesion ? `Sesión Caja Chica · ${sesion.caja_nombre || sesion.id.slice(0, 8)}` : 'Detalle de Sesión'}
        subtitle={sesion ? `Responsable: ${sesion.usuario_nombre || '-'} · Estado: ${sesion.estado}` : undefined}
        hideConfirm={true}
        cancelText="Volver"
      >
        {loading && !sesion ? (
          <div className="p-8 text-center text-sm text-slate-400">Cargando sesión...</div>
        ) : sesion ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              <div>
                <span className="text-slate-400 block">Estado</span>
                <span className="font-black text-slate-900 dark:text-white">{sesion.estado}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Inicial</span>
                <span className="font-mono font-bold">S/ {Number(sesion.monto_inicial || 0).toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Reposiciones</span>
                <span className="font-mono font-bold text-emerald-600">S/ {Number(sesion.monto_reembolsado || 0).toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Gastos</span>
                <span className="font-mono font-bold text-rose-600">S/ {Number(sesion.monto_gastado || 0).toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Saldo Actual</span>
                <span className="font-mono font-black text-[#01a59c]">S/ {saldoActual.toFixed(2)}</span>
              </div>
            </div>

            {estaAbierta && (
              <div className="flex flex-wrap gap-2">
                {canGastar && (
                  <button
                    type="button"
                    onClick={() => setMovModalModo('EGRESO')}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    + Registrar Gasto
                  </button>
                )}
                {canReembolsar && (
                  <button
                    type="button"
                    onClick={() => setMovModalModo('INGRESO')}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    + Registrar Reposición
                  </button>
                )}
                {canCerrar && (
                  <button
                    type="button"
                    onClick={() => setIsCierreOpen(true)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-white hover:bg-amber-600 cursor-pointer ml-auto"
                  >
                    Cerrar y Arquear Sesión
                  </button>
                )}
              </div>
            )}

            <div className="table-container">
              <table className="w-full text-xs">
                <thead className="table-thead">
                  <tr>
                    <th className="p-2.5 text-left">Fecha</th>
                    <th className="p-2.5 text-center">Tipo</th>
                    <th className="p-2.5 text-left">Concepto</th>
                    <th className="p-2.5 text-center">Comprobante</th>
                    <th className="p-2.5 text-right">Monto</th>
                    <th className="p-2.5 text-center">Estado</th>
                    <th className="p-2.5 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {movimientos.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400">
                        Sin movimientos registrados en esta sesión.
                      </td>
                    </tr>
                  ) : (
                    movimientos.map((m) => (
                      <tr key={m.id} className={m.estado === 'ANULADO' ? 'opacity-50 line-through' : ''}>
                        <td className="p-2.5 font-mono whitespace-nowrap">
                          {m.created_at ? new Date(m.created_at).toLocaleString('es-PE') : '-'}
                        </td>
                        <td className="p-2.5 text-center font-bold">{m.tipo_movimiento}</td>
                        <td className="p-2.5">{m.concepto || '-'}</td>
                        <td className="p-2.5 text-center font-mono">
                          {m.serie && m.correlativo ? `${m.serie}-${m.correlativo}` : '-'}
                        </td>
                        <td className={`p-2.5 text-right font-mono font-bold ${m.tipo_movimiento === 'EGRESO' ? 'text-rose-600' : 'text-emerald-600'}`}>
                          S/ {Number(m.total || 0).toFixed(2)}
                        </td>
                        <td className="p-2.5 text-center font-bold">{m.estado}</td>
                        <td className="p-2.5 text-center">
                          {estaAbierta && m.estado !== 'ANULADO' && canAnular && (
                            <button
                              type="button"
                              onClick={() => {
                                setAnularTarget(m)
                                setMotivoAnulacion('')
                              }}
                              className="px-2 py-1 rounded bg-rose-50 text-rose-600 border border-rose-200 font-bold hover:bg-rose-100 cursor-pointer"
                            >
                              Anular
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Modal>

      <EgresoIngresoModal
        isOpen={Boolean(movModalModo)}
        onClose={() => setMovModalModo(null)}
        sesion={sesion}
        modo={movModalModo || 'EGRESO'}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <CierreSesionModal
        isOpen={isCierreOpen}
        onClose={() => setIsCierreOpen(false)}
        sesion={sesion}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <Modal
        isOpen={Boolean(anularTarget)}
        onClose={() => setAnularTarget(null)}
        variant="modal"
        size="md"
        title="Anular Movimiento de Caja Chica"
        confirmText="Confirmar Anulación"
        onConfirm={handleConfirmAnular}
        isProcessing={anulando}
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            Se anulará el movimiento <strong>{anularTarget?.concepto}</strong> por <strong>S/ {Number(anularTarget?.total || 0).toFixed(2)}</strong>.
          </p>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Motivo de Anulación *</label>
            <textarea
              rows={3}
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              placeholder="Ej. Error en digitación de monto o comprobante..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      </Modal>
    </>
  )
}
