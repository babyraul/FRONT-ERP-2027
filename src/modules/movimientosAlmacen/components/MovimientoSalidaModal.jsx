import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CubeIcon,
  DocumentTextIcon,
  PlusIcon
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { ActionCell, DeleteRowButton, NewButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { toast } from '../../../utils/toast'
import api from '../../../utils/api'
import { proveedorController } from '../../proveedores/controllers/proveedor'
import ProveedorModal from '../../proveedores/components/ProveedorModal.jsx'
import { movalmacenController } from '../controllers/movalmacen'

const fieldCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none transition-all text-sm font-medium dark:text-white placeholder:text-slate-400'

const labelCls = 'block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1'

export default function MovimientoSalidaModal({
  isOpen,
  onClose,
  movimientoId = null,
  almacenId,
  catalogos = {},
  onSaved,
  variant = 'inline'
}) {
  const [activeTab, setActiveTab] = useState('cabecera')
  const [currentId, setCurrentId] = useState(movimientoId)
  const [movimiento, setMovimiento] = useState(null)
  const [items, setItems] = useState([])
  const [lotesDisponibles, setLotesDisponibles] = useState([])
  const [proveedores, setProveedores] = useState([])
  const [productosOptions, setProductosOptions] = useState([])
  const [selectedProdPres, setSelectedProdPres] = useState('')
  const [selectedTipoTx, setSelectedTipoTx] = useState('')
  const [selectedCantidad, setSelectedCantidad] = useState('1')
  const [showProveedorModal, setShowProveedorModal] = useState(false)
  const [savingProv, setSavingProv] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const committedItemsRef = useRef({})

  const [form, setForm] = useState({
    id_proveedor: '',
    fecha_movimiento: getTodayStr(),
    tipo_comprobante_id: '53',
    id_orden_compra: '',
    observacion: ''
  })

  const readOnly = Boolean(movimiento?.estado && movimiento.estado !== 'Sin procesar')

  const loadProveedores = async () => {
    const res = await proveedorController.getAll({ activo: true })
    if (res.success) setProveedores(res.data || [])
  }

  const loadDetalle = async (id) => {
    setLoading(true)
    const [detRes, prodRes] = await Promise.all([
      movalmacenController.getById(id),
      api.get('/productos', { params: { limit: 300 } }).catch(() => ({ data: { data: [] } }))
    ])
    setLoading(false)
    if (!detRes.success) return toast.error('Error', detRes.message)

    const mov = detRes.data.movimiento
    const loadedItems = detRes.data.detalles || []
    setMovimiento(mov)
    setItems(loadedItems)
    committedItemsRef.current = Object.fromEntries(loadedItems.map((it) => [it.id, { ...it }]))
    setLotesDisponibles(detRes.data.lotes_disponibles || [])
    setForm({
      id_proveedor: mov.id_proveedor || '',
      fecha_movimiento: String(mov.fecha_movimiento || '').slice(0, 10) || getTodayStr(),
      tipo_comprobante_id: mov.tipo_comprobante_id || '53',
      id_orden_compra: mov.id_orden_compra || '',
      observacion: mov.observacion || ''
    })

    const opts = []
    ;(prodRes.data?.data || [])
      .filter((p) => !p.es_combo)
      .forEach((p) => {
        ;(p.presentaciones || []).forEach((pres) => {
          opts.push({
            value: `${p.id}::${pres.id}`,
            label: `${p.nombre} - ${pres.nombre}`,
            sublabel: p.codigo || pres.cod_barra || ''
          })
        })
      })
    setProductosOptions(opts)
  }

  useEffect(() => {
    if (!isOpen) return
    loadProveedores()
    setCurrentId(movimientoId)
    if (movimientoId) {
      setActiveTab('items')
      loadDetalle(movimientoId)
    } else {
      setMovimiento(null)
      setItems([])
      setActiveTab('cabecera')
      setForm({
        id_proveedor: '',
        fecha_movimiento: getTodayStr(),
        tipo_comprobante_id: '53',
        id_orden_compra: '',
        observacion: ''
      })
    }
  }, [isOpen, movimientoId])

  const tiposSalida = useMemo(
    () => (catalogos.tiposTransaccion || []).filter((t) => t.tipo_movimiento === 2),
    [catalogos.tiposTransaccion]
  )

  useEffect(() => {
    if (tiposSalida.length > 0 && !selectedTipoTx) {
      setSelectedTipoTx(tiposSalida[0].codigo)
    }
  }, [tiposSalida, selectedTipoTx])

  const handleSaveCabecera = async () => {
    if (!form.id_proveedor || !form.fecha_movimiento) {
      return toast.error('Validación', 'Proveedor y fecha son obligatorios.')
    }
    setSaving(true)
    const res = await movalmacenController.createCabecera({
      tipo_movimiento: 2,
      id_almacen_destino: almacenId || undefined,
      id_proveedor: form.id_proveedor,
      tipo_comprobante_id: '53',
      fecha_movimiento: form.fecha_movimiento,
      id_orden_compra: form.id_orden_compra || null,
      observacion: form.observacion || null
    })
    setSaving(false)
    if (!res.success) return toast.error('Error', res.message)

    toast.success('Cabecera registrada', 'Ahora puede agregar los ítems de salida.')
    setCurrentId(res.data.id)
    setActiveTab('items')
    await loadDetalle(res.data.id)
    onSaved?.()
  }

  const handleAddItem = async () => {
    const cantNum = Number(selectedCantidad || 0)
    if (!selectedProdPres || !selectedTipoTx) {
      return toast.warning('Selección incompleta', 'Seleccione un producto y tipo de transacción.')
    }
    if (!Number.isFinite(cantNum) || cantNum <= 0) {
      return toast.warning('Cantidad inválida', 'Ingrese una cantidad mayor a 0.')
    }
    const [producto_id, presentacion_id] = selectedProdPres.split('::')
    if (items.some((i) => i.presentacion_id === presentacion_id && String(i.id_tipo_transaccion) === String(selectedTipoTx))) {
      return toast.error('Duplicado', 'Ese producto con el mismo tipo de transacción ya existe.')
    }
    const res = await movalmacenController.addDetalle(currentId, {
      producto_id,
      presentacion_id,
      id_tipo_transaccion: selectedTipoTx,
      cantidad: cantNum
    })
    if (!res.success) return toast.error('Error', res.message)

    setSelectedProdPres('')
    setSelectedCantidad('1')
    await loadDetalle(currentId)
  }

  const handleSaveItems = async () => {
    if (saving || items.length === 0) return
    setSaving(true)
    const res = await movalmacenController.bulkUpdateDetalles(
      currentId,
      items.map((i) => ({
        id: i.id,
        cantidad: Number(i.cantidad || 0),
        lote_id: i.lote_id || null
      }))
    )
    setSaving(false)
    if (!res.success) return toast.error('Validación', res.message)
    toast.success('Guardado', 'Ítems guardados correctamente.')
    setItems(res.data || [])
    onSaved?.()
    onClose()
  }

  const handleDeleteItem = async (detId) => {
    const res = await movalmacenController.deleteDetalle(currentId, detId)
    if (!res.success) return toast.error('Error', res.message)
    delete committedItemsRef.current[detId]
    setItems((prev) => prev.filter((it) => it.id !== detId))
  }

  const handleChangeItem = (detId, field, value) => {
    setItems((prev) => prev.map((it) => (it.id === detId ? { ...it, [field]: value } : it)))
  }

  const handleCommitItem = (detId, field, rawValue) => {
    const normalized = field === 'cantidad' ? Number(rawValue || 0) : rawValue
    setItems((prev) => prev.map((it) => (it.id === detId ? { ...it, [field]: normalized } : it)))

    const committed = committedItemsRef.current[detId]
    const prevVal = committed ? (committed[field] ?? 0) : 0
    if (normalized === prevVal) return

    committedItemsRef.current[detId] = { ...(committed || {}), [field]: normalized }
    if (field === 'cantidad') {
      const prodName = committed?.producto_nombre || items.find((it) => it.id === detId)?.producto_nombre || 'Producto'
      toast.info('Cambio confirmado', `${prodName}: Cantidad (${prevVal} → ${normalized})`, 1800)
    }
  }

  const handleSaveProveedor = async (provData) => {
    setSavingProv(true)
    const res = await proveedorController.create(provData)
    setSavingProv(false)
    if (!res.success) return toast.error('Error', res.message)
    setShowProveedorModal(false)
    await loadProveedores()
    if (res.data?.id) setForm((p) => ({ ...p, id_proveedor: res.data.id }))
  }

  const hideFooterConfirm =
    readOnly ||
    (activeTab === 'cabecera' && Boolean(currentId)) ||
    (activeTab === 'items' && items.length === 0)

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        variant={variant}
        title={currentId ? `Salida: ${movimiento?.nro_documento_sunat || movimiento?.numero || '...'}` : 'Nueva Salida de Almacén'}
        subtitle={
          currentId
            ? `Estado: ${movimiento?.estado || ''} — Gestión de ítems y lotes de salida`
            : 'Registra la cabecera de la Nota de Egreso y luego agrega los ítems.'
        }
        size="5xl"
        hideConfirm={hideFooterConfirm}
        confirmText={activeTab === 'cabecera' ? 'Guardar cabecera' : 'Guardar cambios'}
        isProcessing={saving}
        onConfirm={activeTab === 'cabecera' ? handleSaveCabecera : handleSaveItems}
      >
        <div className="space-y-4">
          {/* ── NAVEGACIÓN TIPO STICKY SUB-HEADER (Estándar ProductoModal) ── */}
          <div className="sticky -top-6 -mx-6 px-6 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md z-20 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab('cabecera')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'cabecera'
                    ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                <DocumentTextIcon className="h-4 w-4" />
                <span>1. Datos de Movimiento</span>
              </button>

              <button
                type="button"
                disabled={!currentId}
                onClick={() => currentId && setActiveTab('items')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${!currentId
                    ? 'text-slate-400 cursor-not-allowed'
                    : activeTab === 'items'
                      ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs cursor-pointer'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer'
                  }`}
              >
                <CubeIcon className="h-4 w-4" />
                <span>2. Items de Salida</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${activeTab === 'items'
                      ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                      : 'bg-slate-300/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                >
                  {items.length}
                </span>
              </button>
            </div>
          </div>

          {activeTab === 'cabecera' ? (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-10">
                  <SearchableSelect
                    label="Proveedor / Destinatario *"
                    disabled={Boolean(currentId)}
                    options={proveedores.map((p) => ({ value: p.id, label: p.razon_social, sublabel: p.ruc }))}
                    value={form.id_proveedor}
                    onChange={(v) => setForm((p) => ({ ...p, id_proveedor: v }))}
                    placeholder="Buscar proveedor..."
                  />
                </div>
                {!currentId && (
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={() => setShowProveedorModal(true)}
                      className="w-full py-2.5 px-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-[#01a59c] text-xs font-bold flex items-center justify-center gap-1 hover:bg-teal-100 transition-colors cursor-pointer"
                    >
                      <PlusIcon className="h-4 w-4" /> Nuevo
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Fecha Movimiento *</label>
                  <input
                    type="date"
                    disabled={Boolean(currentId)}
                    value={form.fecha_movimiento}
                    onChange={(e) => setForm((p) => ({ ...p, fecha_movimiento: e.target.value }))}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Documento Asociado</label>
                  <input
                    type="text"
                    disabled
                    value="Nota de Egreso (53)"
                    className={`${fieldCls} opacity-75 cursor-not-allowed`}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Orden de Compra"
                    disabled={Boolean(currentId)}
                    emptyOptionLabel="-- Ninguna --"
                    options={(catalogos.ordenesCompra || []).map((oc) => ({
                      value: oc.id,
                      label: `${oc.serie}-${oc.correlativo}`
                    }))}
                    value={form.id_orden_compra}
                    onChange={(v) => setForm((p) => ({ ...p, id_orden_compra: v }))}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Glosa / Observaciones</label>
                <textarea
                  rows={2}
                  disabled={Boolean(currentId)}
                  value={form.observacion}
                  onChange={(e) => setForm((p) => ({ ...p, observacion: e.target.value }))}
                  className={fieldCls}
                />
              </div>
            </div>
          ) : loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Cargando ítems...</div>
          ) : (
            <div className="space-y-4 animate-in fade-in duration-150">
              {!readOnly && (
                <div className="flex flex-col md:flex-row gap-3 items-end p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="flex-1 w-full">
                    <SearchableSelect
                      label="Buscar Producto / Presentación"
                      options={productosOptions}
                      value={selectedProdPres}
                      onChange={setSelectedProdPres}
                      placeholder="Escriba nombre o código..."
                    />
                  </div>
                  <div className="w-full md:w-64">
                    <SearchableSelect
                      label="Tipo Transacción"
                      allowEmpty={false}
                      options={tiposSalida.map((t) => ({ value: t.codigo, label: t.nombre }))}
                      value={selectedTipoTx}
                      onChange={setSelectedTipoTx}
                    />
                  </div>
                  <div className="w-full md:w-28">
                    <label className={labelCls}>Cantidad *</label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={selectedCantidad}
                      onChange={(e) => setSelectedCantidad(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleAddItem()
                        }
                      }}
                      className={`${fieldCls} text-right`}
                    />
                  </div>
                  <NewButton onClick={handleAddItem} label="Agregar" title="Agregar producto a la salida" />
                </div>
              )}

              {(() => {
                const showLoteCol =
                  Boolean(movimiento?.abastecimiento) ||
                  items.some((it) => it.producto_maneja_lotes || it.producto_maneja_series)
                const hoyIso = new Date().toLocaleDateString('en-CA')

                return (
                  <div className="table-container max-h-[45vh] overflow-auto">
                    <table className="w-full text-xs">
                      <thead className="table-thead">
                        <tr>
                          <th className="px-3 py-2.5 text-left">Producto / Presentación</th>
                          <th className="px-3 py-2.5 text-left">Tipo Transacción</th>
                          {showLoteCol && <th className="px-3 py-2.5 text-left">Cod. Lote / Serie</th>}
                          <th className="px-3 py-2.5 text-right">Stock Actual</th>
                          <th className="px-3 py-2.5 text-right">Cantidad</th>
                          <th className="px-3 py-2.5 text-right">Cant. Restante</th>
                          {!readOnly && <th className="px-3 py-2.5 text-center">Acciones</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                        {items.length === 0 ? (
                          <tr><td colSpan={showLoteCol ? 7 : 6} className="px-3 py-8 text-center text-slate-500">Sin ítems agregados.</td></tr>
                        ) : (
                          items.map((item) => {
                            const itemRequiereLote = Boolean(
                              movimiento?.abastecimiento || item.producto_maneja_lotes || item.producto_maneja_series
                            )
                            const lotesProd = lotesDisponibles.filter((l) => l.producto_id === item.producto_id)
                            const loteSel = item.lote_id ? lotesProd.find((l) => l.id === item.lote_id) : null
                            const loteVencido = Boolean(
                              loteSel?.fecha_vencimiento && String(loteSel.fecha_vencimiento).slice(0, 10) < hoyIso
                            )
                            const permiteVencido = ['8', '9'].includes(String(item.id_tipo_transaccion))
                            const stockActual = Number(
                              loteSel ? loteSel.cantidad_disponible : (item.stock_actual ?? 0)
                            )
                            const cantRestante = stockActual - Number(item.cantidad || 0)
                            return (
                              <tr
                                key={item.id}
                                className="odd:bg-white/70 even:bg-slate-50/80 dark:odd:bg-slate-900/40 dark:even:bg-slate-800/40 hover:bg-teal-50/40 dark:hover:bg-teal-950/20 transition-colors"
                              >
                                <td className="px-3 py-2.5">
                                  <span className="font-bold text-slate-800 dark:text-white block leading-snug">
                                    {item.producto_nombre}
                                  </span>
                                  {item.presentacion_nombre && (
                                    <span className="inline-block mt-0.5 text-[11px] font-semibold text-[#01a59c] dark:text-teal-400">
                                      {item.presentacion_nombre}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 font-medium">
                                  {item.tipo_transaccion_nombre || item.id_tipo_transaccion}
                                </td>
                                {showLoteCol && (
                                  <td className="px-3 py-2.5 min-w-[240px]">
                                    {itemRequiereLote ? (
                                      <div className="space-y-1">
                                        <SearchableSelect
                                          disabled={readOnly}
                                          emptyOptionLabel="-- Seleccione lote --"
                                          options={lotesProd.map((l) => {
                                            const fv = l.fecha_vencimiento ? String(l.fecha_vencimiento).slice(0, 10) : '-'
                                            const vencido = fv !== '-' && fv < hoyIso
                                            return {
                                              value: l.id,
                                              label: `${l.codigo_lote}${l.es_serie ? ' [SERIE]' : ''}${vencido ? ' [VENCIDO]' : ''}`,
                                              sublabel: `F.V: ${fv} | Disp: ${l.cantidad_disponible}`
                                            }
                                          })}
                                          value={item.lote_id || ''}
                                          onChange={(v) => handleChangeItem(item.id, 'lote_id', v || null)}
                                          placeholder="Seleccione lote..."
                                        />
                                        {loteVencido && !permiteVencido && (
                                          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                            En cuarentena (R137): solo permitido en Mermas (8) o Desmedros (9).
                                          </p>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-slate-400 text-[11px]">No requiere lote</span>
                                    )}
                                  </td>
                                )}
                                <td className="px-3 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-200">
                                  {stockActual.toFixed(2)}
                                </td>
                                <td className="px-3 py-2.5 text-right">
                                  <input
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    disabled={readOnly}
                                    value={item.cantidad ?? ''}
                                    onChange={(e) => handleChangeItem(item.id, 'cantidad', e.target.value)}
                                    onBlur={(e) => handleCommitItem(item.id, 'cantidad', e.target.value)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                                    className="w-24 px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-right"
                                  />
                                </td>
                                <td
                                  className={`px-3 py-2.5 text-right font-bold ${
                                    cantRestante >= 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {cantRestante.toFixed(2)}
                                </td>
                                {!readOnly && (
                                  <td className="px-3 py-2.5 text-center">
                                    <ActionCell>
                                      <DeleteRowButton onClick={() => handleDeleteItem(item.id)} title="Quitar ítem" />
                                    </ActionCell>
                                  </td>
                                )}
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                )
              })()}
            </div>
          )}
        </div>
      </Modal>

      <ProveedorModal
        isOpen={showProveedorModal}
        onClose={() => setShowProveedorModal(false)}
        onSave={handleSaveProveedor}
        isProcessing={savingProv}
        variant="modal"
      />
    </>
  )
}
