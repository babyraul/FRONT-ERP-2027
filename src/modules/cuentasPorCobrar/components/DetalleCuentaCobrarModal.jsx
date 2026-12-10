import React, { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import CobrarCuotaModal from './CobrarCuotaModal.jsx'
import ReprogramarCuotasModal from './ReprogramarCuotasModal.jsx'
import { cuentasPorCobrarController } from '../controllers/cuentasPorCobrarController.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

export default function DetalleCuentaCobrarModal({ isOpen, onClose, cuentaId, onRefreshList }) {
  const { hasPermission } = usePermission()
  const canCobrar = hasPermission('cuecobrar.cobrar')
  const canReprogramar = hasPermission('cuecobrar.reprogramar')
  const canExtornar = hasPermission('cuecobrar.extornar')

  const [cuenta, setCuenta] = useState(null)
  const [auditoria, setAuditoria] = useState([])
  const [tab, setTab] = useState('cuotas')
  const [loading, setLoading] = useState(false)

  const [cuotaCobrar, setCuotaCobrar] = useState(null)
  const [isReprogOpen, setIsReprogOpen] = useState(false)
  const [extornoTarget, setExtornoTarget] = useState(null)
  const [motivoExtorno, setMotivoExtorno] = useState('')
  const [extornando, setExtornando] = useState(false)

  const loadDetalle = async () => {
    if (!cuentaId) return
    setLoading(true)
    const [resDet, resAud] = await Promise.all([
      cuentasPorCobrarController.obtenerPorId(cuentaId),
      cuentasPorCobrarController.listarAuditoria(cuentaId)
    ])
    if (resDet.success) setCuenta(resDet.data)
    if (resAud.success) setAuditoria(resAud.data || [])
    setLoading(false)
  }

  useEffect(() => {
    if (isOpen && cuentaId) {
      setTab('cuotas')
      loadDetalle()
    }
  }, [isOpen, cuentaId])

  const handleExtornar = async () => {
    if (!extornoTarget || !motivoExtorno.trim()) {
      toast.error('Motivo obligatorio', 'Debe ingresar el motivo de extorno.')
      return
    }
    setExtornando(true)
    const res = await cuentasPorCobrarController.extornar(cuenta.id, extornoTarget.id, {
      motivo_anulacion: motivoExtorno.trim()
    })
    setExtornando(false)
    if (res.success) {
      toast.success('Cobro extornado', 'Se revirtió el cobro y se regeneró la cuota pendiente.')
      setExtornoTarget(null)
      setMotivoExtorno('')
      await loadDetalle()
      onRefreshList?.()
    } else {
      toast.error('Error al extornar', res.message)
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        variant="inline"
        size="3xl"
        title={cuenta ? `Cuenta por Cobrar · ${cuenta.venta_numero || cuenta.id.slice(0, 8)}` : 'Detalle de Cuenta por Cobrar'}
        subtitle={cuenta ? `Cliente: ${cuenta.cliente_nombre || '-'} (${cuenta.cliente_documento || '-'})` : undefined}
        hideConfirm={true}
        cancelText="Volver"
      >
        {loading && !cuenta ? (
          <div className="p-8 text-center text-sm text-slate-400">Cargando información...</div>
        ) : cuenta ? (
          <div className="space-y-4">
            {/* Resumen Cabecera */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              <div>
                <span className="text-slate-400 block">Estado</span>
                <span className="font-black text-slate-900 dark:text-white">{cuenta.estado}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Plazo / Cuotas</span>
                <span className="font-bold font-mono">{cuenta.cant_dias_credito}d / {cuenta.cant_cuotas}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Monto Total</span>
                <span className="font-mono font-bold">S/ {Number(cuenta.monto_total_visual || 0).toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Cobrado</span>
                <span className="font-mono font-bold text-emerald-600">S/ {Number(cuenta.monto_cobrado_visual || 0).toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Saldo Pendiente</span>
                <span className="font-mono font-black text-rose-600">S/ {Number(cuenta.saldo_pendiente_visual || 0).toFixed(2)}</span>
              </div>
            </div>

            {/* Tabs + Acciones */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTab('cuotas')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    tab === 'cuotas'
                      ? 'bg-[#01a59c] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Cronograma de Cuotas ({cuenta.detalles?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('auditoria')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    tab === 'auditoria'
                      ? 'bg-[#01a59c] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Auditoría Inmutable ({auditoria.length})
                </button>
              </div>

              {canReprogramar && ['PENDIENTE', 'PARCIAL'].includes(cuenta.estado) && (
                <button
                  type="button"
                  onClick={() => setIsReprogOpen(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  Reprogramar Cuotas Pendientes
                </button>
              )}
            </div>

            {tab === 'cuotas' ? (
              <div className="table-container">
                <table className="w-full text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="p-2.5 text-center">Cuota</th>
                      <th className="p-2.5 text-center">Programada</th>
                      <th className="p-2.5 text-right">Monto</th>
                      <th className="p-2.5 text-right">Cobrado</th>
                      <th className="p-2.5 text-center">Destino / Banco</th>
                      <th className="p-2.5 text-center">Estado</th>
                      <th className="p-2.5 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(cuenta.detalles || []).map((d) => (
                      <tr key={d.id} className={d.estado === 'ANULADO' ? 'opacity-50 line-through' : ''}>
                        <td className="p-2.5 text-center font-bold">
                          #{d.numero_cuota}{d.subcuota ? `.${d.subcuota}` : ''}
                        </td>
                        <td className="p-2.5 text-center font-mono">{String(d.fecha_programada || '').slice(0, 10)}</td>
                        <td className="p-2.5 text-right font-mono font-bold">S/ {Number(d.monto_visual || 0).toFixed(2)}</td>
                        <td className="p-2.5 text-right font-mono text-emerald-600 font-bold">
                          S/ {Number(d.monto_cobrado_visual || 0).toFixed(2)}
                        </td>
                        <td className="p-2.5 text-center">
                          {d.estado === 'PAGADO'
                            ? `${d.destino_fondo}${d.banco_nombre ? ` · ${d.banco_nombre}` : ''}${d.numero_operacion ? ` (${d.numero_operacion})` : ''}`
                            : '-'}
                        </td>
                        <td className="p-2.5 text-center font-bold">{d.estado}</td>
                        <td className="p-2.5 text-center space-x-1">
                          {d.estado === 'PENDIENTE' && canCobrar && !['PAGADO', 'ANULADO'].includes(cuenta.estado) && (
                            <button
                              type="button"
                              onClick={() => setCuotaCobrar(d)}
                              className="px-2.5 py-1 rounded bg-[#01a59c] text-white font-bold hover:bg-[#018e86] cursor-pointer"
                            >
                              Cobrar
                            </button>
                          )}
                          {d.estado === 'PAGADO' && canExtornar && (
                            <button
                              type="button"
                              onClick={() => {
                                setExtornoTarget(d)
                                setMotivoExtorno('')
                              }}
                              className="px-2.5 py-1 rounded bg-rose-50 text-rose-600 border border-rose-200 font-bold hover:bg-rose-100 cursor-pointer"
                            >
                              Extornar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-container">
                <table className="w-full text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="p-2.5">Fecha</th>
                      <th className="p-2.5">Acción</th>
                      <th className="p-2.5">Usuario</th>
                      <th className="p-2.5 text-right">Monto</th>
                      <th className="p-2.5 text-right">Saldo Nuevo</th>
                      <th className="p-2.5">Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {auditoria.map((a, idx) => {
                      const aud = a.aud || a
                      return (
                        <tr key={aud.id || idx}>
                          <td className="p-2.5 font-mono">{new Date(aud.created_at).toLocaleString('es-PE')}</td>
                          <td className="p-2.5 font-bold">{aud.accion}</td>
                          <td className="p-2.5">{a.usuario_nombre || '-'}</td>
                          <td className="p-2.5 text-right font-mono">S/ {(Number(aud.monto_afectado || 0) / 100).toFixed(2)}</td>
                          <td className="p-2.5 text-right font-mono font-bold">S/ {(Number(aud.saldo_nuevo || 0) / 100).toFixed(2)}</td>
                          <td className="p-2.5">{aud.motivo || '-'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      <CobrarCuotaModal
        isOpen={Boolean(cuotaCobrar)}
        onClose={() => setCuotaCobrar(null)}
        cuenta={cuenta}
        detalle={cuotaCobrar}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <ReprogramarCuotasModal
        isOpen={isReprogOpen}
        onClose={() => setIsReprogOpen(false)}
        cuenta={cuenta}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <Modal
        isOpen={Boolean(extornoTarget)}
        onClose={() => setExtornoTarget(null)}
        variant="modal"
        size="md"
        title="Extornar Cobro Registrado"
        confirmText="Confirmar Extorno"
        onConfirm={handleExtornar}
        isProcessing={extornando}
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            Se anulará el cobro de <strong>S/ {Number(extornoTarget?.monto_cobrado_visual || 0).toFixed(2)}</strong> y se regenerará la cuota pendiente para el cliente.
          </p>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Motivo de Extorno *
            </label>
            <textarea
              rows={3}
              value={motivoExtorno}
              onChange={(e) => setMotivoExtorno(e.target.value)}
              placeholder="Ej. Error en número de operación o cheque rechazado..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      </Modal>
    </>
  )
}
