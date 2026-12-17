import Modal from '../../../components/ui/Modal.jsx'
import { formatearFechaHora } from '../../../utils/Operaciones.js'

export default function AuditoriaMovimientoModal({
  isOpen,
  onClose,
  mov,
  rows = [],
  loading = false,
}) {
  if (!isOpen || !mov) return null

  const head = rows[0] || {}
  const esIngreso = (head.tipo_movimiento ?? mov.tipo_movimiento) === 1
  const esTransferencia = Boolean(mov.id_almacen_origen)
  const fechaProc = head.fecha_procesamiento || mov.updated_at || head.created_at
  const showPrecioVenta = rows.some((r) => Number(r.precio_venta || 0) > 0)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Auditoría de Stock del Movimiento"
      subtitle={`Movimiento: ${mov.nro_documento_sunat || mov.numero || '-'}`}
      size="5xl"
      variant="inline"
      hideConfirm
      cancelText="Volver"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 text-xs">
          <div>
            <span className="text-slate-400 block">Tipo / Documento</span>
            <span
              className={`font-bold ${
                esTransferencia
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : esIngreso
                    ? 'text-[#01a59c]'
                    : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {esTransferencia ? 'Transferencia' : esIngreso ? 'Ingreso' : 'Salida'}
            </span>{' '}
            <span className="font-semibold text-slate-800 dark:text-white">
              · {head.numero_documento || mov.nro_documento_sunat || mov.numero || '-'}
            </span>
            <span className="block text-[11px] text-slate-500">
              {head.tipo_comprobante_desc || mov.tipo_comprobante_desc || '-'}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">
              {esTransferencia ? 'Ruta' : 'Almacén / Proveedor'}
            </span>
            <span className="font-bold text-slate-800 dark:text-white block truncate">
              {esTransferencia
                ? `${mov.almacen_origen_nombre || '-'} → ${mov.almacen_destino_nombre || '-'}`
                : head.almacen_nombre || mov.almacen_nombre || '-'}
            </span>
            <span className="text-[11px] text-slate-500 block truncate">
              {esTransferencia
                ? 'Transferencia interna'
                : `${head.proveedor_nombre || mov.proveedor_nombre || '-'}${head.proveedor_ruc ? ` (${head.proveedor_ruc})` : ''}`}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Fechas</span>
            <span className="font-semibold text-slate-800 dark:text-white block">
              Mov: {formatearFechaHora(head.fecha_movimiento || mov.fecha_movimiento)}
            </span>
            <span className="text-[11px] text-slate-500 block">
              Proc: {formatearFechaHora(fechaProc)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Responsables</span>
            <span className="font-semibold text-slate-800 dark:text-white block truncate">
              Reg: {head.usuario_creador_nombre || '-'}
            </span>
            <span className="text-[11px] text-slate-500 block truncate">
              Aprob: {head.usuario_aprobador_nombre || '-'}
            </span>
          </div>
          {(head.observacion || mov.observacion) && (
            <div className="col-span-2 md:col-span-4 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-500">Glosa:</span> {head.observacion || mov.observacion}
            </div>
          )}
        </div>

        <div className="table-container max-h-[55vh] overflow-auto">
          <table className="w-full text-xs">
            <thead className="table-thead">
              <tr>
                <th className="px-3 py-2.5 text-left">Producto / Presentación</th>
                <th className="px-3 py-2.5 text-left">Transacción</th>
                <th className="px-3 py-2.5 text-left">Lote / F. Venc.</th>
                <th className="px-3 py-2.5 text-right">Cant. Mov.</th>
                <th className="px-3 py-2.5 text-right">Stock Anterior</th>
                <th className="px-3 py-2.5 text-right">Variación</th>
                <th className="px-3 py-2.5 text-right">Stock Actual</th>
                <th className="px-3 py-2.5 text-right">Grabado</th>
                <th className="px-3 py-2.5 text-right">Costo / Total</th>
                {showPrecioVenta && <th className="px-3 py-2.5 text-right">P. Venta</th>}
                <th className="px-3 py-2.5 text-left">Registro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
              {loading ? (
                <tr>
                  <td colSpan={showPrecioVenta ? 11 : 10} className="px-3 py-6 text-center text-slate-500">
                    Cargando auditoría...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={showPrecioVenta ? 11 : 10} className="px-3 py-6 text-center text-slate-500">
                    Sin registros de auditoría.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const mod = Number(r.cantidad_modificada || 0)
                  const pVenta = Number(r.precio_venta || 0)
                  return (
                    <tr
                      key={r.id}
                      className="odd:bg-white/70 even:bg-slate-50/80 dark:odd:bg-slate-900/40 dark:even:bg-slate-800/40"
                    >
                      <td className="px-3 py-2">
                        <span className="font-bold text-slate-800 dark:text-white block">
                          {r.producto_nombre || '-'}
                        </span>
                        <span className="text-[11px] text-slate-500 block">
                          {r.producto_codigo ? `${r.producto_codigo} · ` : ''}
                          {r.presentacion_nombre || '-'}
                          {r.multiplica_por && Number(r.multiplica_por) > 1 ? ` (x${r.multiplica_por})` : ''}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300 font-medium">
                        {r.tipo_transaccion_nombre || '-'}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                        {r.codigo_lote ? (
                          <>
                            <span className="font-semibold block">{r.codigo_lote}</span>
                            {r.fecha_vencimiento && (
                              <span className="text-[11px] text-slate-400">
                                {formatearFechaHora(r.fecha_vencimiento)}
                              </span>
                            )}
                          </>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{Number(r.cantidad_movimiento || 0)}</td>
                      <td className="px-3 py-2 text-right">{Number(r.cantidad_anterior || 0)}</td>
                      <td
                        className={`px-3 py-2 text-right font-bold ${
                          mod >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {mod >= 0 ? `+${mod}` : mod}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{Number(r.cantidad_actual || 0)}</td>
                      <td className="px-3 py-2 text-right font-bold text-[#01a59c] dark:text-teal-400">
                        {Number(r.cantidad_grabada || 0)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className="block">S/ {Number(r.precio_costo || 0).toFixed(2)}</span>
                        <span className="text-[11px] text-slate-400 block">
                          Tot: S/ {Number(r.total_linea || 0).toFixed(2)}
                        </span>
                      </td>
                      {showPrecioVenta && (
                        <td className="px-3 py-2 text-right font-semibold text-teal-700 dark:text-teal-300">
                          {pVenta > 0 ? `S/ ${pVenta.toFixed(2)}` : '-'}
                        </td>
                      )}
                      <td className="px-3 py-2 text-[11px] text-slate-500 whitespace-nowrap">
                        {formatearFechaHora(r.created_at)}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  )
}
