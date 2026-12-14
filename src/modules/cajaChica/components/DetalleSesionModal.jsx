import { useState, useEffect, useCallback } from 'react'
import { PrinterIcon, ArrowDownTrayIcon, DocumentTextIcon, CheckBadgeIcon, ShoppingBagIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import EgresoIngresoModal from './EgresoIngresoModal.jsx'
import CierreSesionModal from './CierreSesionModal.jsx'
import ValesModal from './ValesModal.jsx'
import RendirValeModal from './RendirValeModal.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { imprimirHojaRendicion } from '../utils/rendicionPrint.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { exportToExcel } from '../../../utils/exportExcel.js'
import { toast } from '../../../utils/toast.js'

const REVISION_OPTIONS = [
  { value: 'PENDIENTE_REVISION', label: 'PENDIENTE_REVISION' },
  { value: 'REVISADO', label: 'REVISADO' },
  { value: 'OBSERVADO', label: 'OBSERVADO (Con nota)' }
]

export default function DetalleSesionModal({ isOpen, onClose, sesionId, caja = null, onRefreshList }) {
  const { hasPermission } = usePermission()
  const canGastar = hasPermission('caja_chica.gastar')
  const canReembolsar = hasPermission('caja_chica.reembolsar')
  const canCerrar = hasPermission('caja_chica.cerrar')
  const canAnular = hasPermission('caja_chica.anular')
  const canAdmin = hasPermission('caja_chica.administrar')
  const canVerTotales = hasPermission('caja_chica.ver_totales_cierre') || canAdmin
  const canEnviarCompras = hasPermission('listcompras.crear')

  const [detalle, setDetalle] = useState(null)
  const [loading, setLoading] = useState(false)
  const [movModalModo, setMovModalModo] = useState(null)
  const [isCierreOpen, setIsCierreOpen] = useState(false)
  const [isValeOpen, setIsValeOpen] = useState(false)
  const [rendirValeTarget, setRendirValeTarget] = useState(null)
  const [anularValeTarget, setAnularValeTarget] = useState(null)
  const [anularTarget, setAnularTarget] = useState(null)
  const [motivoAnulacion, setMotivoAnulacion] = useState('')
  const [anulando, setAnulando] = useState(false)

  const [revisionTarget, setRevisionTarget] = useState(null)
  const [estadoRevision, setEstadoRevision] = useState('REVISADO')
  const [notaRevision, setNotaRevision] = useState('')
  const [revisando, setRevisando] = useState(false)

  const [sustentoTarget, setSustentoTarget] = useState(null)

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
    if (!motivoAnulacion.trim()) {
      toast.error('Motivo requerido', 'Ingrese el motivo de anulación.')
      return
    }
    setAnulando(true)
    const res = anularValeTarget
      ? await cajaChicaController.anularVale(anularValeTarget.id, { motivo: motivoAnulacion.trim() })
      : await cajaChicaController.anularMovimiento(anularTarget.id, { motivo: motivoAnulacion.trim() })
    setAnulando(false)
    if (res.success) {
      toast.success('Anulación completada', 'Los saldos fueron actualizados.')
      setAnularTarget(null)
      setAnularValeTarget(null)
      setMotivoAnulacion('')
      await loadDetalle()
      onRefreshList?.()
    } else {
      toast.error('Error al anular', res.message)
    }
  }

  const handleGuardarRevision = async () => {
    if (!revisionTarget) return
    if (estadoRevision === 'OBSERVADO' && !notaRevision.trim()) {
      toast.error('Nota requerida', 'Ingrese la nota de observación.')
      return
    }
    setRevisando(true)
    const res = await cajaChicaController.revisarMovimiento(revisionTarget.id, {
      estado_revision: estadoRevision,
      nota_revision: notaRevision.trim() || null
    })
    setRevisando(false)
    if (res.success) {
      toast.success('Revisión actualizada', `Marcado como ${estadoRevision}.`)
      setRevisionTarget(null)
      loadDetalle()
    } else {
      toast.error('Error al revisar', res.message)
    }
  }

  const handleEnviarCompras = async (m) => {
    const res = await cajaChicaController.enviarACompras(m.id)
    if (res.success) {
      toast.success('Enviado a Compras', 'Se generó el registro en Compras sin duplicar egreso de caja.')
      loadDetalle()
    } else {
      toast.error('No se pudo enviar a Compras', res.message)
    }
  }

  const handleImprimirRendicion = async (formato) => {
    const res = await cajaChicaController.obtenerHojaRendicion(sesionId)
    if (!res.success || !res.data) {
      toast.error('Error al generar rendición', res.message)
      return
    }
    imprimirHojaRendicion(res.data, formato)
  }

  const handleExportExcel = () => {
    const rows = (detalle?.movimientos || []).map((m) => ({
      Fecha: m.fecha_comprobante || (m.created_at ? new Date(m.created_at).toLocaleDateString('es-PE') : '-'),
      Tipo: m.tipo_movimiento,
      Categoría: m.categoria_nombre || '-',
      Área: m.area_destino || '-',
      Concepto: m.concepto,
      Proveedor: m.proveedor_nombre || '-',
      RUC: m.proveedor_ruc || '-',
      Comprobante: m.serie && m.correlativo ? `${m.tipo_comprobante_id || ''} ${m.serie}-${m.correlativo}` : '-',
      Subtotal: Number(m.subtotal || 0).toFixed(2),
      IGV: Number(m.igv || 0).toFixed(2),
      Total: Number(m.total || 0).toFixed(2),
      Revisión: m.estado_revision || '-',
      Estado: m.estado
    }))
    exportToExcel(rows, `CajaChica_Sesion_${sesionId.slice(0, 8)}`, 'Movimientos')
  }

  const sesion = detalle?.sesion
  const movimientos = detalle?.movimientos || []
  const vales = detalle?.vales || []
  const arqueos = detalle?.arqueos || []
  const totales = detalle?.totales || []
  const estaAbierta = sesion?.estado === 'ABIERTA'
  const puedeVerTotalesEfectivo = detalle?.puede_ver_totales_cierre ?? canVerTotales
  const valesPendientes = Number(detalle?.monto_vales_pendientes || 0)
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
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              <div>
                <span className="text-slate-400 block">Estado</span>
                <span className="font-black text-slate-900 dark:text-white">{sesion.estado}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Inicial</span>
                <span className="font-mono font-bold">
                  {estaAbierta && !puedeVerTotalesEfectivo ? '••••••' : `S/ ${Number(sesion.monto_inicial || 0).toFixed(2)}`}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Reposiciones</span>
                <span className="font-mono font-bold text-emerald-600">
                  {estaAbierta && !puedeVerTotalesEfectivo ? '••••••' : `S/ ${Number(sesion.monto_reembolsado || 0).toFixed(2)}`}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Gastos</span>
                <span className="font-mono font-bold text-rose-600">S/ {Number(sesion.monto_gastado || 0).toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Vales Por Rendir</span>
                <span className="font-mono font-bold text-amber-600">S/ {valesPendientes.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Saldo Teórico</span>
                <span className="font-mono font-black text-[#01a59c]">
                  {estaAbierta && !puedeVerTotalesEfectivo ? '••••••' : `S/ ${saldoActual.toFixed(2)}`}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {estaAbierta && canGastar && (
                <>
                  <button
                    type="button"
                    onClick={() => setMovModalModo('EGRESO')}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    + Registrar Gasto
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsValeOpen(true)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
                  >
                    + Entregar Vale
                  </button>
                </>
              )}
              {estaAbierta && canReembolsar && (
                <button
                  type="button"
                  onClick={() => setMovModalModo('INGRESO')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                >
                  + Registrar Reposición
                </button>
              )}

              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowDownTrayIcon className="h-3.5 w-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={() => handleImprimirRendicion('A4')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <PrinterIcon className="h-3.5 w-3.5" />
                Rendición A4
              </button>
              <button
                type="button"
                onClick={() => handleImprimirRendicion('80MM')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <PrinterIcon className="h-3.5 w-3.5" />
                Ticket 80mm
              </button>

              {estaAbierta && canCerrar && (
                <button
                  type="button"
                  onClick={() => setIsCierreOpen(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-white hover:bg-amber-600 cursor-pointer ml-auto"
                >
                  Cerrar y Arquear Sesión
                </button>
              )}
            </div>

            {!estaAbierta && totales.length > 0 && (
              <div className="p-3.5 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800 space-y-2 text-xs">
                <p className="font-bold text-teal-800 dark:text-teal-300">Conciliación y Arqueo de Cierre</p>
                {totales.map((t) => (
                  <div key={t.id} className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono">
                    <div>Sistema: <strong>S/ {Number(t.monto_sistema || 0).toFixed(2)}</strong></div>
                    <div>Declarado: <strong>S/ {Number(t.monto_declarado || 0).toFixed(2)}</strong></div>
                    <div>Vales Pend.: <strong>S/ {Number(t.monto_vales_pendientes || 0).toFixed(2)}</strong></div>
                    <div>Diferencia: <strong className={Math.abs(Number(t.diferencia || 0)) < 0.01 ? 'text-emerald-600' : 'text-amber-600'}>S/ {Number(t.diferencia || 0).toFixed(2)}</strong></div>
                    <div>Resolución: <strong>{t.resolucion_diferencia || 'CUADRADO'}</strong></div>
                  </div>
                ))}
                {arqueos.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    {arqueos.map((a) => (
                      <span key={a.id} className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        S/ {Number(a.denominacion).toFixed(2)} × {a.cantidad} = S/ {Number(a.subtotal).toFixed(2)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {vales.length > 0 && (
              <div className="table-container">
                <div className="px-3 py-2 text-xs font-bold bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800">
                  Vales Provisionales / Entregas a Rendir ({vales.length})
                </div>
                <table className="w-full text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="p-2 text-left">Vale</th>
                      <th className="p-2 text-left">Beneficiario</th>
                      <th className="p-2 text-left">Concepto</th>
                      <th className="p-2 text-center">Límite</th>
                      <th className="p-2 text-right">Entregado</th>
                      <th className="p-2 text-right">Rendido</th>
                      <th className="p-2 text-center">Estado</th>
                      <th className="p-2 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {vales.map((v) => (
                      <tr key={v.id}>
                        <td className="p-2 font-mono font-bold">{v.correlativo}</td>
                        <td className="p-2">{v.beneficiario_nombre}</td>
                        <td className="p-2">{v.concepto}</td>
                        <td className="p-2 text-center font-mono">{String(v.fecha_limite || '').slice(0, 10)}</td>
                        <td className="p-2 text-right font-mono font-bold">S/ {Number(v.monto_entregado || 0).toFixed(2)}</td>
                        <td className="p-2 text-right font-mono">S/ {Number(v.monto_rendido || 0).toFixed(2)}</td>
                        <td className="p-2 text-center font-bold">{v.estado}</td>
                        <td className="p-2 text-center space-x-1">
                          {estaAbierta && v.estado === 'ENTREGADO' && canGastar && (
                            <button
                              type="button"
                              onClick={() => setRendirValeTarget(v)}
                              className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold hover:bg-emerald-100 cursor-pointer"
                            >
                              Rendir
                            </button>
                          )}
                          {estaAbierta && v.estado === 'ENTREGADO' && canAnular && (
                            <button
                              type="button"
                              onClick={() => {
                                setAnularValeTarget(v)
                                setAnularTarget(null)
                                setMotivoAnulacion('')
                              }}
                              className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200 font-bold hover:bg-rose-100 cursor-pointer"
                            >
                              Anular
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="table-container">
              <table className="w-full text-xs">
                <thead className="table-thead">
                  <tr>
                    <th className="p-2.5 text-left">Fecha</th>
                    <th className="p-2.5 text-center">Tipo</th>
                    <th className="p-2.5 text-left">Cat. / Área</th>
                    <th className="p-2.5 text-left">Concepto</th>
                    <th className="p-2.5 text-center">Comprobante</th>
                    <th className="p-2.5 text-right">Monto</th>
                    <th className="p-2.5 text-center">Revisión</th>
                    <th className="p-2.5 text-center">Estado</th>
                    <th className="p-2.5 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {movimientos.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-400">
                        Sin movimientos registrados en esta sesión.
                      </td>
                    </tr>
                  ) : (
                    movimientos.map((m) => {
                      const esAjuste = String(m.tipo_movimiento || '').startsWith('AJUSTE_')
                      const esOrigenCxP = Boolean(m.comprobante_id) && !m.compra_id
                      const puedeEnviarCompras =
                        m.estado !== 'ANULADO' &&
                        m.tipo_movimiento === 'EGRESO' &&
                        !m.compra_id &&
                        !m.comprobante_id &&
                        ['01', '03'].includes(m.tipo_comprobante_id) &&
                        Boolean(m.serie && m.correlativo) &&
                        canEnviarCompras

                      return (
                        <tr key={m.id} className={m.estado === 'ANULADO' ? 'opacity-50 line-through' : ''}>
                          <td className="p-2.5 font-mono whitespace-nowrap">
                            {m.fecha_comprobante || (m.created_at ? new Date(m.created_at).toLocaleDateString('es-PE') : '-')}
                          </td>
                          <td className="p-2.5 text-center font-bold">{m.tipo_movimiento}</td>
                          <td className="p-2.5">
                            <div>{m.categoria_nombre || '-'}</div>
                            {m.area_destino && <div className="text-[10px] text-slate-400">{m.area_destino}</div>}
                          </td>
                          <td className="p-2.5">
                            <div>{m.concepto || '-'}</div>
                            {m.proveedor_nombre && (
                              <div className="text-[10px] text-slate-400">{m.proveedor_nombre} {m.proveedor_ruc ? `(${m.proveedor_ruc})` : ''}</div>
                            )}
                          </td>
                          <td className="p-2.5 text-center font-mono">
                            {m.serie && m.correlativo ? `${m.tipo_comprobante_id || ''} ${m.serie}-${m.correlativo}` : '-'}
                            {(m.foto_comprobante || m.archivo_pdf) && (
                              <button
                                type="button"
                                onClick={() => setSustentoTarget(m)}
                                className="ml-1.5 inline-flex items-center text-[#01a59c] hover:underline cursor-pointer"
                                title="Ver adjunto"
                              >
                                <DocumentTextIcon className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                          <td
                            className={`p-2.5 text-right font-mono font-bold ${
                              m.tipo_movimiento === 'EGRESO' || m.tipo_movimiento === 'AJUSTE_FALTANTE'
                                ? 'text-rose-600'
                                : 'text-emerald-600'
                            }`}
                          >
                            S/ {Number(m.total || 0).toFixed(2)}
                          </td>
                          <td className="p-2.5 text-center">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                m.estado_revision === 'REVISADO'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : m.estado_revision === 'OBSERVADO'
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {m.estado_revision || 'PENDIENTE'}
                            </span>
                          </td>
                          <td className="p-2.5 text-center font-bold">{m.estado}</td>
                          <td className="p-2.5 text-center space-x-1 whitespace-nowrap">
                            {canAdmin && m.estado !== 'ANULADO' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRevisionTarget(m)
                                  setEstadoRevision(m.estado_revision || 'REVISADO')
                                  setNotaRevision(m.nota_revision || '')
                                }}
                                className="p-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 cursor-pointer inline-flex"
                                title="Revisar gasto"
                              >
                                <CheckBadgeIcon className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {puedeEnviarCompras && (
                              <button
                                type="button"
                                onClick={() => handleEnviarCompras(m)}
                                className="p-1 rounded bg-teal-50 text-[#01a59c] hover:bg-teal-100 cursor-pointer inline-flex"
                                title="Enviar a Compras"
                              >
                                <ShoppingBagIcon className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {m.compra_id && (
                              <span className="px-1.5 py-0.5 rounded bg-teal-50 text-[#01a59c] text-[10px] font-bold">En Compras</span>
                            )}
                            {esOrigenCxP && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold" title="Extornar desde CxP (R92)">
                                CxP
                              </span>
                            )}
                            {estaAbierta && m.estado !== 'ANULADO' && !m.comprobante_id && !esAjuste && canAnular && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAnularTarget(m)
                                  setAnularValeTarget(null)
                                  setMotivoAnulacion('')
                                }}
                                className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200 font-bold hover:bg-rose-100 cursor-pointer"
                              >
                                Anular
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })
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
        caja={caja}
        modo={movModalModo || 'EGRESO'}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <ValesModal
        isOpen={isValeOpen}
        onClose={() => setIsValeOpen(false)}
        sesion={sesion}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <RendirValeModal
        isOpen={Boolean(rendirValeTarget)}
        onClose={() => setRendirValeTarget(null)}
        vale={rendirValeTarget}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <CierreSesionModal
        isOpen={isCierreOpen}
        onClose={() => setIsCierreOpen(false)}
        sesion={sesion}
        montoValesPendientes={valesPendientes}
        puedeVerTotalesProp={puedeVerTotalesEfectivo}
        onSuccess={() => {
          loadDetalle()
          onRefreshList?.()
        }}
      />

      <Modal
        isOpen={Boolean(anularTarget || anularValeTarget)}
        onClose={() => {
          setAnularTarget(null)
          setAnularValeTarget(null)
        }}
        variant="modal"
        size="md"
        title={anularValeTarget ? 'Anular Vale Provisional' : 'Anular Movimiento de Caja Chica'}
        confirmText="Confirmar Anulación"
        onConfirm={handleConfirmAnular}
        isProcessing={anulando}
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            Se anulará <strong>{anularValeTarget ? anularValeTarget.correlativo : anularTarget?.concepto}</strong> por{' '}
            <strong>S/ {Number(anularValeTarget ? anularValeTarget.monto_entregado : anularTarget?.total || 0).toFixed(2)}</strong>.
          </p>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Motivo de Anulación *</label>
            <textarea
              rows={3}
              value={motivoAnulacion}
              onChange={(e) => setMotivoAnulacion(e.target.value)}
              placeholder="Ej. Error en digitación..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(revisionTarget)}
        onClose={() => setRevisionTarget(null)}
        variant="modal"
        size="md"
        title="Revisión de Gasto (R201)"
        confirmText="Guardar Revisión"
        onConfirm={handleGuardarRevision}
        isProcessing={revisando}
      >
        <div className="space-y-3 text-xs">
          <SearchableSelect
            label="Estado de Revisión"
            options={REVISION_OPTIONS}
            value={estadoRevision}
            onChange={(v) => setEstadoRevision(v || 'REVISADO')}
            allowEmpty={false}
          />
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Nota de revisión {estadoRevision === 'OBSERVADO' ? '*' : '(opcional)'}
            </label>
            <input
              type="text"
              value={notaRevision}
              onChange={(e) => setNotaRevision(e.target.value)}
              placeholder="Ej. Falta foto del comprobante..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(sustentoTarget)}
        onClose={() => setSustentoTarget(null)}
        variant="modal"
        size="lg"
        title={`Sustento Digital · ${sustentoTarget?.concepto || ''}`}
        hideConfirm={true}
        cancelText="Cerrar"
      >
        {sustentoTarget?.foto_comprobante && (
          <img src={sustentoTarget.foto_comprobante} alt="Sustento" className="max-h-[70vh] mx-auto rounded-lg" />
        )}
        {sustentoTarget?.archivo_pdf && (
          <iframe src={sustentoTarget.archivo_pdf} title="Sustento PDF" className="w-full h-[70vh] rounded-lg" />
        )}
      </Modal>
    </>
  )
}
