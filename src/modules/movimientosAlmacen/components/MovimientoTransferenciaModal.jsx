import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowsRightLeftIcon,
  CubeIcon,
  PaperAirplaneIcon
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import ListSkeleton from '../../../components/ui/ListSkeleton.jsx'
import { ActionCell, DeleteRowButton, NewButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr } from '../../../components/ui/dateRangeUtils.js'
import { toast } from '../../../utils/toast'
import api from '../../../utils/api'
import { movalmacenController } from '../controllers/movalmacen'

/**
 * Modal inline de Transferencias entre Almacenes (Intra e Inter-Sucursal).
 * No exige proveedor ni turno de caja abierto (R124, R139).
 */
export default function MovimientoTransferenciaModal({
  isOpen,
  onClose,
  movimientoId = null,
  almacenId = '',
  catalogos = {},
  canProcesar = false,
  onSaved,
  onRequestDespachar,
  variant = 'inline'
}) {
  const [activeTab, setActiveTab] = useState('cabecera')
  const [currentId, setCurrentId] = useState(movimientoId)
  const [movimiento, setMovimiento] = useState(null)
  const [items, setItems] = useState([])
  const [lotesDisponibles, setLotesDisponibles] = useState([])
  const [productosOptions, setProductosOptions] = useState([])
  const [selectedProdPres, setSelectedProdPres] = useState('')
  const [selectedCantidad, setSelectedCantidad] = useState('1')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const committedItemsRef = useRef({})

  const almacenesOrigen = useMemo(() => catalogos.almacenes || [], [catalogos.almacenes])
  const almacenesEmpresa = useMemo(
    () => (catalogos.almacenesEmpresa?.length ? catalogos.almacenesEmpresa : almacenesOrigen),
    [catalogos.almacenesEmpresa, almacenesOrigen]
  )

  const [form, setForm] = useState({
    id_almacen_origen: '',
    id_almacen_destino: '',
    fecha_movimiento: getTodayStr(),
    observacion: ''
  })

  const readOnly = Boolean(movimiento?.estado && movimiento.estado !== 'Sin procesar')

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
      id_almacen_origen: mov.id_almacen_origen || '',
      id_almacen_destino: mov.id_almacen_destino || '',
      fecha_movimiento: String(mov.fecha_movimiento || '').slice(0, 10) || getTodayStr(),
      observacion: mov.observacion || ''
    })

    const opts = []
      ; (prodRes.data?.data || [])
        .filter((p) => !p.es_combo)
        .forEach((p) => {
          ; (p.presentaciones || []).forEach((pres) => {
            opts.push({
              value: `${p.id}::${pres.id}`,
              label: `${p.nombre} - ${pres.nombre}`,
              sublabel: p.codigo || pres.cod_barra || ''
            })
          })
        })
    setProductosOptions(opts)
  }

  const defaultsRef = useRef({ almacenId, almacenesOrigen })
  useEffect(() => {
    defaultsRef.current = { almacenId, almacenesOrigen }
  }, [almacenId, almacenesOrigen])

  useEffect(() => {
    if (!isOpen) return
    setCurrentId(movimientoId)
    if (movimientoId) {
      setActiveTab('items')
      loadDetalle(movimientoId)
    } else {
      setMovimiento(null)
      setItems([])
      setLotesDisponibles([])
      setActiveTab('cabecera')
      const { almacenId: almId, almacenesOrigen: origenes } = defaultsRef.current
      const defaultOrigen =
        (almId && origenes.some((a) => a.id === almId) ? almId : origenes[0]?.id) || ''
      setForm({
        id_almacen_origen: defaultOrigen,
        id_almacen_destino: '',
        fecha_movimiento: getTodayStr(),
        observacion: ''
      })
    }
  }, [isOpen, movimientoId])

  const almOrigenObj = useMemo(
    () =>
      almacenesOrigen.find((a) => a.id === form.id_almacen_origen) ||
      almacenesEmpresa.find((a) => a.id === form.id_almacen_origen) ||
      null,
    [almacenesOrigen, almacenesEmpresa, form.id_almacen_origen]
  )
  const almDestinoObj = useMemo(
    () => almacenesEmpresa.find((a) => a.id === form.id_almacen_destino) || null,
    [almacenesEmpresa, form.id_almacen_destino]
  )

  const esInterSucursal = Boolean(
    almOrigenObj && almDestinoObj && almOrigenObj.branch_id && almDestinoObj.branch_id && almOrigenObj.branch_id !== almDestinoObj.branch_id
  )

  const destinosOptions = useMemo(
    () =>
      almacenesEmpresa
        .filter((a) => a.id !== form.id_almacen_origen)
        .map((a) => ({
          value: a.id,
          label: `${a.nombre}${a.sucursal_nombre ? ` (${a.sucursal_nombre})` : ''}`,
          sublabel:
            almOrigenObj && a.branch_id === almOrigenObj.branch_id
              ? 'Misma sucursal (1 paso)'
              : 'Otra sucursal (En tránsito)'
        })),
    [almacenesEmpresa, form.id_almacen_origen, almOrigenObj]
  )

  const handleSaveCabecera = async () => {
    if (!form.id_almacen_origen || !form.id_almacen_destino || !form.fecha_movimiento) {
      return toast.error('Validación', 'Almacén origen, almacén destino y fecha son obligatorios.')
    }
    if (form.id_almacen_origen === form.id_almacen_destino) {
      return toast.error('Validación', 'El almacén origen y destino no pueden ser el mismo (R124).')
    }

    setSaving(true)
    let res
    if (currentId) {
      res = await movalmacenController.updateCabecera(currentId, {
        id_almacen_destino: form.id_almacen_destino,
        fecha_movimiento: form.fecha_movimiento,
        observacion: form.observacion || null
      })
    } else {
      res = await movalmacenController.createCabecera({
        tipo_movimiento: 2,
        tipo_comprobante_id: '53',
        id_almacen_origen: form.id_almacen_origen,
        id_almacen_destino: form.id_almacen_destino,
        fecha_movimiento: form.fecha_movimiento,
        observacion: form.observacion || null
      })
    }
    setSaving(false)
    if (!res.success) return toast.error('Error', res.message)

    toast.success(
      currentId ? 'Cabecera actualizada' : 'Transferencia iniciada',
      'Ahora agregue los productos y cantidades a transferir.'
    )
    const targetId = currentId || res.data.id
    setCurrentId(targetId)
    setActiveTab('items')
    await loadDetalle(targetId)
    onSaved?.()
  }

  const handleAddItem = async () => {
    const cantNum = Number(selectedCantidad || 0)
    if (!selectedProdPres) {
      return toast.warning('Selección incompleta', 'Seleccione un producto y presentación.')
    }
    if (!Number.isFinite(cantNum) || cantNum <= 0) {
      return toast.warning('Cantidad inválida', 'Ingrese una cantidad mayor a 0.')
    }
    const [producto_id, presentacion_id] = selectedProdPres.split('::')
    if (items.some((i) => i.presentacion_id === presentacion_id && String(i.id_tipo_transaccion) === '5')) {
      return toast.error('Duplicado', 'Ese producto ya fue agregado a la transferencia.')
    }
    const res = await movalmacenController.addDetalle(currentId, {
      producto_id,
      presentacion_id,
      id_tipo_transaccion: '5',
      cantidad: cantNum
    })
    if (!res.success) return toast.error('Error', res.message)

    setSelectedProdPres('')
    setSelectedCantidad('1')
    await loadDetalle(currentId)
  }

  const persistItems = async (closeAfterSave = true) => {
    if (saving || items.length === 0) return false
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
    if (!res.success) {
      toast.error('Validación', res.message)
      return false
    }
    toast.success('Guardado', 'Ítems de transferencia actualizados correctamente.')
    setItems(res.data || [])
    onSaved?.()
    if (closeAfterSave) onClose()
    return true
  }

  const handleSaveItems = async () => {
    await persistItems(true)
  }

  const handleDespacharDesdeModal = async () => {
    const ok = await persistItems(false)
    if (!ok) return
    onClose()
    onRequestDespachar?.({
      ...movimiento,
      id: currentId,
      almacen_origen_nombre: movimiento?.almacen_origen_nombre || almOrigenObj?.nombre,
      almacen_destino_nombre: movimiento?.almacen_destino_nombre || almDestinoObj?.nombre,
      almacen_origen_branch_id: movimiento?.almacen_origen_branch_id || almOrigenObj?.branch_id,
      almacen_destino_branch_id: movimiento?.almacen_destino_branch_id || almDestinoObj?.branch_id,
      cant_movs: items.length
    })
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

  const showLoteCol =
    Boolean(movimiento?.abastecimiento) ||
    items.some((it) => it.producto_maneja_lotes || it.producto_maneja_series)
  const hoyIso = new Date().toLocaleDateString('en-CA')

  const hideFooterConfirm =
    readOnly ||
    (activeTab === 'items' && items.length === 0)

  const extraHeader =
    !readOnly && activeTab === 'items' && currentId && items.length > 0 && canProcesar ? (
      <button
        type="button"
        onClick={handleDespacharDesdeModal}
        disabled={saving}
      >
      </button>
    ) : null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      title={currentId ? `Transferencia: ${movimiento?.numero || '...'}` : 'Nueva Transferencia entre Almacenes'}
      subtitle={
        currentId
          ? `Estado: ${movimiento?.estado || ''} — ${movimiento?.almacen_origen_nombre || almOrigenObj?.nombre || ''} → ${movimiento?.almacen_destino_nombre || almDestinoObj?.nombre || ''}`
          : 'Traslada stock entre almacenes de la misma sucursal (1 paso) o entre sucursales (En tránsito).'
      }
      size="5xl"
      hideConfirm={hideFooterConfirm}
      confirmText={activeTab === 'cabecera' ? (currentId ? 'Actualizar cabecera' : 'Guardar y continuar') : 'Guardar cambios'}
      isProcessing={saving}
      extraHeader={extraHeader}
      onConfirm={activeTab === 'cabecera' ? handleSaveCabecera : handleSaveItems}
    >
      <div className="space-y-4">
        <div className="sticky -top-6 -mx-6 px-6 py-2.5 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md z-20 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('cabecera')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'cabecera'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <ArrowsRightLeftIcon className="h-4 w-4" />
              <span>1. Datos de Transferencia</span>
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
              <span>2. Ítems a Transferir</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px]  font-black ${activeTab === 'items'
                  ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                  : 'bg-slate-300/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
              >
                {items.length}
              </span>
            </button>
          </div>

          {almOrigenObj && almDestinoObj && (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${esInterSucursal
                ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                }`}
            >
              {esInterSucursal
                ? 'Inter-Sucursal (En tránsito · 2 pasos)'
                : 'Intra-Sucursal (Aplicación directa · 1 paso)'}
            </span>
          )}
        </div>

        {activeTab === 'cabecera' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-150">
            <div>
              <SearchableSelect
                label="Almacén Origen *"
                disabled={Boolean(currentId)}
                options={almacenesOrigen.map((a) => ({
                  value: a.id,
                  label: `${a.nombre}${a.sucursal_nombre ? ` (${a.sucursal_nombre})` : ''}`,
                  sublabel: a.es_principal ? 'Principal' : undefined
                }))}
                value={form.id_almacen_origen}
                onChange={(v) =>
                  setForm((p) => ({
                    ...p,
                    id_almacen_origen: v,
                    id_almacen_destino: p.id_almacen_destino === v ? '' : p.id_almacen_destino
                  }))
                }
                placeholder="Seleccione almacén origen..."
              />
            </div>

            <div>
              <SearchableSelect
                label="Almacén Destino *"
                disabled={readOnly}
                options={destinosOptions}
                value={form.id_almacen_destino}
                onChange={(v) => setForm((p) => ({ ...p, id_almacen_destino: v }))}
                placeholder="Seleccione almacén destino..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Fecha Movimiento *</label>
              <input
                type="date"
                disabled={readOnly}
                value={form.fecha_movimiento}
                onChange={(e) => setForm((p) => ({ ...p, fecha_movimiento: e.target.value }))}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Documento / Tipo Operación</label>
              <input
                type="text"
                disabled
                value="Nota de Egreso (53) — SALIDA POR TRANSFERENCIA ENTRE ALMACENES"
                className="input-field"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Glosa / Observaciones</label>
              <textarea
                rows={2}
                disabled={readOnly}
                placeholder="Motivo del traslado, guía de remisión interna o referencia..."
                value={form.observacion}
                onChange={(e) => setForm((p) => ({ ...p, observacion: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-in fade-in duration-150">
            {!readOnly && (
              <div className="flex flex-col md:flex-row gap-3 items-end p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                <div className="flex-1 w-full">
                  <SearchableSelect
                    label="Buscar Producto / Presentación"
                    options={productosOptions}
                    value={selectedProdPres}
                    onChange={setSelectedProdPres}
                    placeholder="Escriba nombre o código..."
                  />
                </div>
                <div className="w-full md:w-28">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Cantidad *</label>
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
                    className="input-field text-right tabular-nums"
                  />
                </div>
                <NewButton
                  onClick={handleAddItem}
                  label="Agregar"
                  title="Agregar producto a la transferencia"
                  size="md"
                  className="w-full md:w-auto h-[40px] px-4 shrink-0"
                />
              </div>
            )}

            <div className="table-container max-h-[45vh] overflow-auto border-2 border-slate-200 dark:border-slate-700 rounded-xl shadow-md ring-1 ring-slate-900/5 dark:ring-white/5">
              <table className="w-full text-xs">
                <thead className="table-thead border-b-2 border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Producto / Presentación</th>
                    {showLoteCol && <th className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Cod. Lote / Serie</th>}
                    <th className="px-3 py-2.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Stock Origen</th>
                    <th className="px-3 py-2.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Cant. a Transferir</th>
                    <th className="px-3 py-2.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Stock Restante</th>
                    {!readOnly && <th className="px-3 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                  {loading ? (
                    <tr>
                      <td colSpan={(showLoteCol ? 5 : 4) + (readOnly ? 0 : 1)} className="p-3">
                        <ListSkeleton rows={4} />
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td colSpan={(showLoteCol ? 5 : 4) + (readOnly ? 0 : 1)} className="px-3 py-8 text-center text-slate-500">
                        Sin ítems agregados a la transferencia.
                      </td>
                    </tr>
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
                      const stockActual = Number(loteSel ? loteSel.cantidad_disponible : (item.stock_actual ?? 0))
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
                                  {loteVencido && (
                                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                      Lote vencido en cuarentena (R137): no puede transferirse.
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">No requiere lote</span>
                              )}
                            </td>
                          )}
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-700 dark:text-slate-200">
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
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur()
                              }}
                              className="input-field w-24 py-1 text-xs text-right tabular-nums"
                            />
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-bold tabular-nums ${cantRestante >= 0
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
          </div>
        )}
      </div>
    </Modal>
  )
}
