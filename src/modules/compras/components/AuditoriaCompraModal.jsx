import { useState, useEffect, useCallback, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import KpiSummary from '../../../components/ui/KpiSummary.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { formatearFechaHora } from '../../../utils/Operaciones.js'
import { toast } from '../../../utils/toast.js'

const BADGE_CLASSES = {
  ACEPTADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  ANULADO: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  PAGADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  PARCIAL: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  PENDIENTE: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  RECIBIDO: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
}

export default function AuditoriaCompraModal({ isOpen, onClose, compraId }) {
  const [compra, setCompra] = useState(null)
  const [auditoria, setAuditoria] = useState([])
  const [loading, setLoading] = useState(false)

  const loadAuditoria = useCallback(async () => {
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
      loadAuditoria()
    }
  }, [isOpen, compraId, loadAuditoria])

  const resumenResponsables = useMemo(() => {
    const eventoRegistro = auditoria.find((a) =>
      ['CREACION', 'IMPORTACION_XML', 'IMPORTACION_OCR', 'CONVERSION_SIRE'].includes(a.accion)
    )
    const eventoProceso = auditoria.find((a) => a.accion === 'PROCESAMIENTO')
    const eventosRecepcion = auditoria.filter((a) => a.accion === 'RECEPCION_ALMACEN')
    const eventoAnulacion = auditoria.find((a) => a.accion === 'ANULACION')

    return {
      eventoRegistro,
      eventoProceso,
      eventosRecepcion,
      eventoAnulacion,
    }
  }, [auditoria])

  if (!isOpen || !compraId) return null

  const kpiItems = compra
    ? [
        {
          label: 'Total Comprobante',
          value: Number(compra.total || 0),
          currency: true,
          prefix: compra.id_moneda || 'PEN',
        },
        {
          label: 'Estado Compra',
          value: compra.estado || 'PENDIENTE',
          tone:
            compra.estado === 'ACEPTADO'
              ? 'teal'
              : compra.estado === 'ANULADO'
                ? 'danger'
                : 'muted',
        },
        {
          label: 'Estado Pago',
          value: compra.estado_pago || 'PENDIENTE',
          tone: compra.estado_pago === 'PAGADO' ? 'teal' : 'default',
        },
        {
          label: 'Recepción Almacén',
          value: compra.estado_recepcion || 'PENDIENTE',
          tone: compra.estado_recepcion === 'RECIBIDO' ? 'teal' : 'muted',
        },
      ]
    : []

  const recepciones = compra?.movimientos_almacen || []
  const detalles = compra?.detalles || []

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="inline"
      title={compra ? `Auditoría Compra ${compra.serie}-${compra.correlativo}` : 'Auditoría de Compra'}
      subtitle={
        compra
          ? `${compra.proveedor_razon_social || ''} (${compra.proveedor_ruc || '-'}) · Registro ${formatearFechaHora(compra.fecha_registro || compra.created_at)} · Emisión ${formatearFechaHora(compra.fecha_emision)}`
          : 'Cargando trazabilidad de la compra...'
      }
      showFooter={false}
    >
      {loading && !compra ? (
        <div className="py-12 text-center text-xs text-slate-500">Cargando auditoría detallada...</div>
      ) : compra ? (
        <div className="space-y-6">
          <KpiSummary items={kpiItems} />

          {/* Trazabilidad de Responsables */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 space-y-1">
              <p className="text-[11px] font-bold uppercase text-slate-500">Registrado por</p>
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                {resumenResponsables.eventoRegistro?.usuario_nombre || compra.usuario_nombre || '-'}
              </p>
              <p className="text-slate-500">
                {formatearFechaHora(
                  resumenResponsables.eventoRegistro?.created_at || compra.fecha_registro || compra.created_at
                )}
              </p>
              <p className="text-[11px] font-semibold text-[#01a59c]">
                Origen: {compra.tipo_origen} {compra.archivo_xml ? `(${compra.archivo_xml})` : ''}
              </p>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 space-y-1">
              <p className="text-[11px] font-bold uppercase text-slate-500">Procesado por</p>
              {resumenResponsables.eventoProceso ? (
                <>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">
                    {resumenResponsables.eventoProceso.usuario_nombre || '-'}
                  </p>
                  <p className="text-slate-500">
                    {formatearFechaHora(resumenResponsables.eventoProceso.created_at)}
                  </p>
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {compra.tipo_pago === '6' ? 'Crédito (CxP)' : 'Contado'} · {compra.estado_pago}
                  </p>
                </>
              ) : (
                <p className="text-slate-400 font-semibold pt-1">Pendiente de procesamiento</p>
              )}
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 space-y-1">
              <p className="text-[11px] font-bold uppercase text-slate-500">Recepciones en Almacén</p>
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                {recepciones.length > 0
                  ? `${recepciones.length} movimiento(s) · ${compra.estado_recepcion}`
                  : `Sin recepciones (${compra.estado_recepcion})`}
              </p>
              {resumenResponsables.eventosRecepcion.length > 0 && (
                <p className="text-slate-500">
                  Última: {resumenResponsables.eventosRecepcion[0].usuario_nombre || '-'} (
                  {formatearFechaHora(resumenResponsables.eventosRecepcion[0].created_at)})
                </p>
              )}
              {resumenResponsables.eventoAnulacion && (
                <p className="text-[11px] font-bold text-rose-600">
                  Anulada por {resumenResponsables.eventoAnulacion.usuario_nombre || '-'} el{' '}
                  {formatearFechaHora(resumenResponsables.eventoAnulacion.created_at)}
                </p>
              )}
            </div>
          </div>

          {/* Detalles de la compra */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Detalle de Productos ({detalles.length})
            </h3>
            <div className="table-container overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="table-thead">
                  <tr>
                    <th className="px-3 py-2.5">Producto / Presentación</th>
                    <th className="px-3 py-2.5 text-right">Cant.</th>
                    <th className="px-3 py-2.5 text-right">Recibido</th>
                    <th className="px-3 py-2.5 text-right">P. Costo</th>
                    <th className="px-3 py-2.5 text-right">P. Venta</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {detalles.map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          {d.producto_nombre || d.descripcion_proveedor || 'Producto'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {d.presentacion_nombre || '-'}
                          {d.codigo_sku_proveedor ? ` · SKU: ${d.codigo_sku_proveedor}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">{Number(d.cantidad || 0)}</td>
                      <td className="px-3 py-2 text-right font-bold text-[#01a59c]">
                        {Number(d.cantidad_recibida || 0)}
                      </td>
                      <td className="px-3 py-2 text-right">{Number(d.precio_unitario || 0).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-teal-700 dark:text-teal-300">
                        {Number(d.precio_venta || 0) > 0 ? Number(d.precio_venta).toFixed(2) : '-'}
                      </td>
                      <td className="px-3 py-2 text-right font-bold">{Number(d.total || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recepciones en Almacén */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Recepciones en Almacén ({recepciones.length})
            </h3>
            <div className="table-container overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="table-thead">
                  <tr>
                    <th className="px-3 py-2.5">Movimiento</th>
                    <th className="px-3 py-2.5">Comprobante</th>
                    <th className="px-3 py-2.5">Fecha / Hora</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="px-3 py-2.5">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recepciones.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                        Aún no existen ingresos a almacén vinculados a esta compra.
                      </td>
                    </tr>
                  ) : (
                    recepciones.map((m) => (
                      <tr key={m.id}>
                        <td className="px-3 py-2 font-bold">{m.numero || '-'}</td>
                        <td className="px-3 py-2">
                          {m.nro_documento_sunat || `${m.serie || ''}-${m.correlativo || ''}`}
                        </td>
                        <td className="px-3 py-2">{formatearFechaHora(m.fecha_movimiento)}</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          S/ {Number(m.total || 0).toFixed(2)}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              BADGE_CLASSES[m.estado] || BADGE_CLASSES.PENDIENTE
                            }`}
                          >
                            {m.estado}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Historial de auditoria_compras */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Historial de Auditoría ({auditoria.length})
            </h3>
            <div className="table-container overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="table-thead">
                  <tr>
                    <th className="px-3 py-2.5">Fecha / Hora</th>
                    <th className="px-3 py-2.5">Acción</th>
                    <th className="px-3 py-2.5">Usuario</th>
                    <th className="px-3 py-2.5">Estado Ant.</th>
                    <th className="px-3 py-2.5">Estado Nuevo</th>
                    <th className="px-3 py-2.5">Motivo / Sustento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {auditoria.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-400">
                        Sin eventos registrados en auditoría.
                      </td>
                    </tr>
                  ) : (
                    auditoria.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2">{formatearFechaHora(a.created_at)}</td>
                        <td className="px-3 py-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-bold text-[10px]">
                            {a.accion}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-semibold">{a.usuario_nombre || '-'}</td>
                        <td className="px-3 py-2 text-slate-500">{a.estado_anterior || '-'}</td>
                        <td className="px-3 py-2 font-bold">{a.estado_nuevo || '-'}</td>
                        <td className="px-3 py-2">{a.motivo || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
