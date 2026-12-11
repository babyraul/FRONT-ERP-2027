import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../../../components/ui/Modal.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { comprasController } from '../controllers/comprasController.js'
import RecepcionCompraModal from './RecepcionCompraModal.jsx'
import NotaCreditoCompraModal from './NotaCreditoCompraModal.jsx'
import VincularMovimientoModal from './VincularMovimientoModal.jsx'
import AnularCompraModal from './AnularCompraModal.jsx'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

const BADGE_CLASSES = {
  ACEPTADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  ANULADO: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  PAGADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  PARCIAL: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  PENDIENTE: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  RECIBIDO: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  CONCILIADO_SIRE: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  REGISTRADO: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}

export default function DetalleCompraModal({
  isOpen,
  onClose,
  compraId,
  catalogos = { almacenes: [], movimientos_sin_compra: [] },
  onEditar,
  onChanged,
}) {
  const navigate = useNavigate()
  const { hasPermission } = usePermission()
  const canEditar = hasPermission('listcompras.editar') || hasPermission('compras.editar')
  const canAnular = hasPermission('listcompras.anular') || hasPermission('compras.anular') || hasPermission('listcompras.eliminar')
  const canRecepcionar = hasPermission('listcompras.recepcionar') || hasPermission('compras.recepcionar') || hasPermission('listcompras.crear')

  const [tab, setTab] = useState('items')
  const [compra, setCompra] = useState(null)
  const [auditoria, setAuditoria] = useState([])
  const [loading, setLoading] = useState(false)

  const [isRecepcionOpen, setIsRecepcionOpen] = useState(false)
  const [isNcOpen, setIsNcOpen] = useState(false)
  const [isVincularOpen, setIsVincularOpen] = useState(false)
  const [isAnularOpen, setIsAnularOpen] = useState(false)

  const loadDetalle = useCallback(async () => {
    if (!compraId) return
    setLoading(true)
    const [resDet, resAud] = await Promise.all([
      comprasController.obtenerPorId(compraId),
      comprasController.listarAuditoriaCompra(compraId),
    ])
    setLoading(false)
    if (resDet.success) setCompra(resDet.data)
    else toast.error('Error al cargar compra', resDet.message)
    if (resAud.success) setAuditoria(resAud.data || [])
  }, [compraId])

  useEffect(() => {
    if (isOpen && compraId) {
      setTab('items')
      loadDetalle()
    }
  }, [isOpen, compraId, loadDetalle])

  if (!isOpen || !compraId) return null

  const cxp = compra?.cuenta_por_pagar
  const puedeModificarCiclo =
    compra &&
    compra.estado !== 'ANULADO' &&
    compra.estado_recepcion === 'PENDIENTE' &&
    Number(cxp?.monto_pagado || 0) === 0

  const handleUpdated = () => {
    loadDetalle()
    onChanged?.()
  }

  const kpiItems = compra
    ? [
        {
          label: 'Total Comprobante',
          value: Number(compra.total || 0),
          currency: true,
          prefix: compra.id_moneda || 'PEN',
          sub: compra.aplica_detraccion ? `Detracción: ${Number(compra.monto_detraccion || 0).toFixed(2)}` : undefined,
        },
        {
          label: 'Flete Prorrateable',
          value: Number(compra.monto_flete || 0),
          currency: true,
          prefix: compra.id_moneda || 'PEN',
          tone: 'muted',
        },
        {
          label: 'Saldo CxP Pendiente',
          value: Number(cxp?.saldo_pendiente ?? (compra.estado_pago === 'PAGADO' ? 0 : compra.total) ?? 0),
          currency: true,
          prefix: compra.id_moneda || 'PEN',
          tone: Number(cxp?.saldo_pendiente || 0) > 0 ? 'danger' : 'teal',
        },
        {
          label: 'Estado Recepción',
          value: compra.estado_recepcion || 'PENDIENTE',
          tone: compra.estado_recepcion === 'RECIBIDO' ? 'teal' : 'default',
        },
      ]
    : []

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        variant="inline"
        title={compra ? `Compra ${compra.serie}-${compra.correlativo}` : 'Detalle de Compra'}
        subtitle={
          compra
            ? `${compra.proveedor_razon_social || ''} (${compra.proveedor_ruc || '-'}) · Emisión ${String(compra.fecha_emision || '').slice(0, 10)}`
            : 'Cargando información...'
        }
        showFooter={false}
        extraHeader={
          compra && (
            <div className="flex flex-wrap items-center gap-2">
              {canRecepcionar && compra.estado !== 'ANULADO' && compra.estado_recepcion !== 'RECIBIDO' && (
                <button
                  type="button"
                  onClick={() => setIsRecepcionOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#01a59c] hover:bg-[#018e86] text-white text-xs font-bold cursor-pointer"
                >
                  Recepcionar en Almacén
                </button>
              )}
              {canRecepcionar && compra.estado !== 'ANULADO' && compra.estado_recepcion === 'PENDIENTE' && (
                <button
                  type="button"
                  onClick={() => setIsVincularOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Vincular Ingreso Previo
                </button>
              )}
              {canAnular && compra.estado !== 'ANULADO' && compra.tipo_comprobante_id !== '07' && (
                <button
                  type="button"
                  onClick={() => setIsNcOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-700 text-xs font-bold cursor-pointer"
                >
                  Nota de Crédito (07)
                </button>
              )}
              {canEditar && puedeModificarCiclo && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.()
                    onEditar?.(compra)
                  }}
                  className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700 text-xs font-bold cursor-pointer"
                >
                  Editar
                </button>
              )}
              {canAnular && puedeModificarCiclo && (
                <button
                  type="button"
                  onClick={() => setIsAnularOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-700 text-xs font-bold cursor-pointer"
                >
                  Anular
                </button>
              )}
            </div>
          )
        }
      >
        {loading && !compra ? (
          <div className="py-12 text-center text-xs text-slate-500">Cargando detalle de la compra...</div>
        ) : compra ? (
          <div className="space-y-6">
            {/* Badges de estado */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`px-2.5 py-1 rounded-full font-bold ${BADGE_CLASSES[compra.estado] || BADGE_CLASSES.PENDIENTE}`}>
                Estado: {compra.estado}
              </span>
              <span className={`px-2.5 py-1 rounded-full font-bold ${BADGE_CLASSES[compra.estado_pago] || BADGE_CLASSES.PENDIENTE}`}>
                Pago: {compra.estado_pago} ({compra.tipo_pago === '6' ? 'Crédito' : 'Contado'})
              </span>
              <span className={`px-2.5 py-1 rounded-full font-bold ${BADGE_CLASSES[compra.estado_recepcion] || BADGE_CLASSES.PENDIENTE}`}>
                Recepción: {compra.estado_recepcion}
              </span>
              <span className={`px-2.5 py-1 rounded-full font-bold ${BADGE_CLASSES[compra.estado_sunat] || BADGE_CLASSES.REGISTRADO}`}>
                SUNAT/SIRE: {compra.estado_sunat}
              </span>
              <span className="px-2.5 py-1 rounded-full font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {compra.es_formal ? 'Formal' : 'Informal'} · {compra.tipo_origen}
              </span>
            </div>

            <KpiSummary items={kpiItems} />

            {/* Sub-pestañas */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              {[
                { key: 'items', label: `Ítems (${compra.detalles?.length || 0})` },
                { key: 'almacen', label: `Movimientos Almacén (${compra.movimientos_almacen?.length || 0})` },
                { key: 'cxp', label: 'Cuenta por Pagar' },
                { key: 'auditoria', label: `Auditoría (${auditoria.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    tab === t.key
                      ? 'bg-[#01a59c] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'items' && (
              <div className="table-container overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="px-3 py-2.5">Producto / Presentación</th>
                      <th className="px-3 py-2.5">Afectación</th>
                      <th className="px-3 py-2.5 text-right">Cant. Comprada</th>
                      <th className="px-3 py-2.5 text-right">Cant. Recibida</th>
                      <th className="px-3 py-2.5 text-right">P. Unit.</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(compra.detalles || []).map((d) => (
                      <tr key={d.id}>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {d.producto_nombre || d.descripcion_proveedor || 'Producto'}
                            {d.es_bonificacion && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-bold">
                                BONIF.
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{d.presentacion_nombre || '-'}</div>
                        </td>
                        <td className="px-3 py-2 font-mono">{d.tipo_afectacion_igv_id || '10'}</td>
                        <td className="px-3 py-2 text-right font-mono">{Number(d.cantidad || 0)}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-[#01a59c]">
                          {Number(d.cantidad_recibida || 0)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">{Number(d.precio_unitario || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">{Number(d.total || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'almacen' && (
              <div className="table-container overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="px-3 py-2.5">Número</th>
                      <th className="px-3 py-2.5">Comprobante</th>
                      <th className="px-3 py-2.5">Fecha</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(compra.movimientos_almacen || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                          Aún no hay movimientos de almacén vinculados a esta compra.
                        </td>
                      </tr>
                    ) : (
                      compra.movimientos_almacen.map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-2 font-mono font-bold">{m.numero || '-'}</td>
                          <td className="px-3 py-2 font-mono">{m.nro_documento_sunat || `${m.serie || ''}-${m.correlativo || ''}`}</td>
                          <td className="px-3 py-2 font-mono">{String(m.fecha_movimiento || '').slice(0, 10)}</td>
                          <td className="px-3 py-2 text-right font-mono">S/ {Number(m.total || 0).toFixed(2)}</td>
                          <td className="px-3 py-2">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
                              {m.estado}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'cxp' && (
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 text-xs space-y-3">
                {cxp ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <span className="text-slate-500 block">Estado CxP</span>
                        <strong className="text-slate-900 dark:text-white">{cxp.estado}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Monto Total</span>
                        <strong className="font-mono">{cxp.id_moneda} {Number(cxp.monto_total || 0).toFixed(2)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Pagado</span>
                        <strong className="font-mono text-emerald-600">{cxp.id_moneda} {Number(cxp.monto_pagado || 0).toFixed(2)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Saldo Pendiente</span>
                        <strong className="font-mono text-rose-600">{cxp.id_moneda} {Number(cxp.saldo_pendiente || 0).toFixed(2)}</strong>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => navigate('/cuepagar')}
                        className="px-3.5 py-2 rounded-xl bg-[#01a59c] hover:bg-[#018e86] text-white font-bold cursor-pointer"
                      >
                        Gestionar Cuotas en Cuentas por Pagar
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-slate-500">Esta compra no generó cuenta por pagar pendiente.</p>
                )}
              </div>
            )}

            {tab === 'auditoria' && (
              <div className="table-container overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="px-3 py-2.5">Fecha</th>
                      <th className="px-3 py-2.5">Acción</th>
                      <th className="px-3 py-2.5">Usuario</th>
                      <th className="px-3 py-2.5">Motivo / Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {auditoria.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                          Sin eventos registrados.
                        </td>
                      </tr>
                    ) : (
                      auditoria.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-mono">{new Date(a.created_at).toLocaleString('es-PE')}</td>
                          <td className="px-3 py-2 font-bold">{a.accion}</td>
                          <td className="px-3 py-2">{a.usuario_nombre || '-'}</td>
                          <td className="px-3 py-2">{a.motivo || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      <RecepcionCompraModal
        isOpen={isRecepcionOpen}
        onClose={() => setIsRecepcionOpen(false)}
        compra={compra}
        almacenes={catalogos?.almacenes || []}
        onSuccess={handleUpdated}
      />

      <NotaCreditoCompraModal
        isOpen={isNcOpen}
        onClose={() => setIsNcOpen(false)}
        compra={compra}
        onSuccess={handleUpdated}
      />

      <VincularMovimientoModal
        isOpen={isVincularOpen}
        onClose={() => setIsVincularOpen(false)}
        compra={compra}
        movimientos={catalogos?.movimientos_sin_compra || []}
        onSuccess={handleUpdated}
      />

      <AnularCompraModal
        isOpen={isAnularOpen}
        onClose={() => setIsAnularOpen(false)}
        compra={compra}
        onSuccess={handleUpdated}
      />
    </>
  )
}
