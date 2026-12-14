import { useState, useEffect, useCallback } from 'react'
import { PrinterIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import { guiasController } from '../controllers/guiasController.js'
import { imprimirGuiaPdf } from '../utils/guiaPdfPrint.js'
import AnularGuiaModal from './AnularGuiaModal.jsx'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

const BADGE_CLASSES = {
  EMITIDO: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300',
  ANULADO: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  ACEPTADO: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  PENDIENTE: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  RECHAZADO: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  ERROR: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
  REGISTRADO: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
}

const ESTADOS_SUNAT = ['REGISTRADO', 'PENDIENTE', 'ACEPTADO', 'RECHAZADO', 'ERROR']

export default function DetalleGuiaModal({ isOpen, onClose, guiaId, onChanged }) {
  const { hasPermission } = usePermission()
  const canEditar = hasPermission('guias.editar')
  const canEliminar = hasPermission('guias.eliminar')

  const [tab, setTab] = useState('items')
  const [guia, setGuia] = useState(null)
  const [loading, setLoading] = useState(false)
  const [estadoSunatEdit, setEstadoSunatEdit] = useState('REGISTRADO')
  const [obsSunat, setObsSunat] = useState('')
  const [savingEstado, setSavingEstado] = useState(false)
  const [isAnularOpen, setIsAnularOpen] = useState(false)

  const loadDetalle = useCallback(async () => {
    if (!guiaId) return
    setLoading(true)
    const res = await guiasController.obtenerPorId(guiaId)
    setLoading(false)
    if (res.success && res.data) {
      setGuia(res.data)
      setEstadoSunatEdit(res.data.estado_sunat || 'REGISTRADO')
      setObsSunat(res.data.observacion || '')
    } else {
      toast.error('Error al cargar guía', res.message)
    }
  }, [guiaId])

  useEffect(() => {
    if (isOpen && guiaId) {
      setTab('items')
      loadDetalle()
    }
  }, [isOpen, guiaId, loadDetalle])

  if (!isOpen || !guiaId) return null

  const numeroFormateado = guia ? `${guia.serie}-${String(guia.correlativo || '').padStart(6, '0')}` : ''

  const handleActualizarEstado = async () => {
    setSavingEstado(true)
    const res = await guiasController.actualizarEstado(guia.id, {
      estado_sunat: estadoSunatEdit,
      observacion: obsSunat,
    })
    setSavingEstado(false)
    if (res.success) {
      toast.success('Estado actualizado', `Estado SUNAT cambiado a ${estadoSunatEdit}.`)
      loadDetalle()
      onChanged?.()
    } else {
      toast.error('Error al actualizar estado', res.message)
    }
  }

  const handleImprimir = () => {
    const ok = imprimirGuiaPdf(guia)
    if (!ok) {
      toast.warning('Ventana bloqueada', 'Permite ventanas emergentes para imprimir el PDF.')
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        variant="inline"
        size="5xl"
        title={guia ? `Guía ${numeroFormateado}` : 'Detalle de Guía de Remisión'}
        subtitle={
          guia
            ? `${guia.tipo_comprobante_id === '31' ? '31 - Transportista' : '09 - Remitente'} · Destinatario: ${guia.cliente_nombre || '-'}`
            : 'Cargando información...'
        }
        showFooter={false}
      >
        {loading || !guia ? (
          <div className="py-12 text-center text-xs text-slate-500">Cargando detalle de la guía...</div>
        ) : (
          <div className="space-y-5">
            {/* Barra de estados y acciones */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${BADGE_CLASSES[guia.estado] || BADGE_CLASSES.EMITIDO}`}>
                  Estado: {guia.estado}
                </span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${BADGE_CLASSES[guia.estado_sunat] || BADGE_CLASSES.REGISTRADO}`}>
                  SUNAT: {guia.estado_sunat}
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                  {guia.modalidad_transporte === '01' ? '01 - Público' : '02 - Privado'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleImprimir}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                >
                  <PrinterIcon className="h-4 w-4" />
                  Imprimir PDF
                </button>
                {canEliminar && guia.estado !== 'ANULADO' && (
                  <button
                    type="button"
                    onClick={() => setIsAnularOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
                  >
                    Anular Guía
                  </button>
                )}
              </div>
            </div>

            {/* Datos maestros */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1">
                <div className="font-bold text-[#01a59c] uppercase text-[11px]">Destinatario y Origen</div>
                <div><span className="text-slate-500">Cliente:</span> <strong>{guia.cliente_nombre}</strong></div>
                <div><span className="text-slate-500">Documento:</span> <span className="font-mono">{guia.cliente_documento}</span></div>
                <div><span className="text-slate-500">Almacén:</span> {guia.almacen_nombre}</div>
                {guia.venta_serie && (
                  <div>
                    <span className="text-slate-500">Venta Ref.:</span>{' '}
                    <span className="font-mono font-bold">{guia.venta_serie}-{guia.venta_correlativo}</span>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1">
                <div className="font-bold text-[#01a59c] uppercase text-[11px]">Ruta y Fechas</div>
                <div><span className="text-slate-500">Emisión:</span> {String(guia.fecha_emision || '').slice(0, 10)} · <span className="text-slate-500">Traslado:</span> <strong>{String(guia.fecha_traslado || '').slice(0, 10)}</strong></div>
                <div><span className="text-slate-500">Partida:</span> [{guia.ubigeo_partida}] {guia.direccion_partida}</div>
                <div><span className="text-slate-500">Llegada:</span> [{guia.ubigeo_llegada}] {guia.direccion_llegada}</div>
                <div><span className="text-slate-500">Motivo:</span> {guia.motivo_traslado_id} - {guia.motivo_traslado_desc}</div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1">
                <div className="font-bold text-[#01a59c] uppercase text-[11px]">Transporte y Carga</div>
                {guia.modalidad_transporte === '01' ? (
                  <>
                    <div><span className="text-slate-500">Transportista:</span> <strong>{guia.transportista_razon_social || '-'}</strong></div>
                    <div><span className="text-slate-500">RUC:</span> <span className="font-mono">{guia.transportista_ruc || '-'}</span></div>
                    <div><span className="text-slate-500">MTC:</span> {guia.transportista_mtc || '-'}</div>
                  </>
                ) : (
                  <>
                    <div><span className="text-slate-500">Conductor:</span> <strong>{guia.conductor_nombre || '-'}</strong></div>
                    <div><span className="text-slate-500">Licencia:</span> <span className="font-mono">{guia.conductor_licencia || '-'}</span></div>
                    <div><span className="text-slate-500">Placa:</span> <span className="font-mono font-bold">{guia.vehiculo_placa || '-'}</span></div>
                  </>
                )}
                <div><span className="text-slate-500">Peso / Bultos:</span> <strong>{guia.peso} kg</strong> · {guia.num_bultos} bulto(s)</div>
              </div>
            </div>

            {guia.motivo_anulacion && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                <strong>Motivo de Anulación:</strong> {guia.motivo_anulacion}
              </div>
            )}

            {/* Control estado SUNAT (solo guiás.editar) */}
            {canEditar && guia.estado !== 'ANULADO' && (
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Sincronizar Estado SUNAT
                  </label>
                  <select
                    value={estadoSunatEdit}
                    onChange={(e) => setEstadoSunatEdit(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                  >
                    {ESTADOS_SUNAT.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Observación / Respuesta
                  </label>
                  <input
                    type="text"
                    value={obsSunat}
                    onChange={(e) => setObsSunat(e.target.value)}
                    placeholder="Ticket o nota de sincronización..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                <button
                  type="button"
                  disabled={savingEstado}
                  onClick={handleActualizarEstado}
                  className="px-4 py-2 rounded-xl bg-[#01a59c] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {savingEstado ? 'Guardando...' : 'Actualizar SUNAT'}
                </button>
              </div>
            )}

            {/* Tabs Ítems / Auditoría */}
            <div className="flex gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
              <button
                type="button"
                onClick={() => setTab('items')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  tab === 'items' ? 'bg-[#01a59c] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Bienes Transportados ({guia.items?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setTab('auditoria')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  tab === 'auditoria' ? 'bg-[#01a59c] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Auditoría ({guia.auditoria?.length || 0})
              </button>
            </div>

            {tab === 'items' ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Código</th>
                      <th className="px-3 py-2">Producto</th>
                      <th className="px-3 py-2">Presentación</th>
                      <th className="px-3 py-2">Lote</th>
                      <th className="px-3 py-2 text-right">Cantidad</th>
                      <th className="px-3 py-2 text-right">Peso (kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(guia.items || []).map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="px-3 py-2">{idx + 1}</td>
                        <td className="px-3 py-2 font-mono">{it.producto_codigo || '-'}</td>
                        <td className="px-3 py-2 font-semibold">{it.producto_nombre}</td>
                        <td className="px-3 py-2">{it.presentacion_nombre || 'PRINCIPAL'}</td>
                        <td className="px-3 py-2 font-mono">{it.codigo_lote || '-'}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">{Number(it.cantidad || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-mono">{Number(it.peso_total || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2">Fecha</th>
                      <th className="px-3 py-2">Acción</th>
                      <th className="px-3 py-2">Usuario</th>
                      <th className="px-3 py-2">Estado</th>
                      <th className="px-3 py-2">SUNAT</th>
                      <th className="px-3 py-2">Motivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(guia.auditoria || []).map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2 font-mono">{new Date(a.created_at).toLocaleString('es-PE')}</td>
                        <td className="px-3 py-2 font-bold">{a.accion}</td>
                        <td className="px-3 py-2">{a.usuario_nombre || '-'}</td>
                        <td className="px-3 py-2">{a.estado_anterior || '-'} → {a.estado_nuevo || '-'}</td>
                        <td className="px-3 py-2">{a.estado_sunat_anterior || '-'} → {a.estado_sunat_nuevo || '-'}</td>
                        <td className="px-3 py-2">{a.motivo || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>

      <AnularGuiaModal
        isOpen={isAnularOpen}
        onClose={() => setIsAnularOpen(false)}
        guia={guia}
        onSuccess={() => {
          loadDetalle()
          onChanged?.()
        }}
      />
    </>
  )
}
