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
import { usePermission } from '../../../hooks/usePermission'
import { toast } from '../../../utils/toast'
import api from '../../../utils/api'
import { proveedorController } from '../../proveedores/controllers/proveedor'
import ProveedorModal from '../../proveedores/components/ProveedorModal.jsx'
import { movalmacenController } from '../controllers/movalmacen'

const DOCS_INGRESO = [
  { id: '01', label: 'Factura Electrónica', typeTotal: true },
  { id: '03', label: 'Boleta de Venta Electrónica', typeTotal: true },
  { id: '52', label: 'Nota de Ingreso', typeTotal: true },
  { id: '09', label: 'Guía de Remisión - Remitente', typeTotal: false }
]

const fieldCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none transition-all text-sm font-medium dark:text-white placeholder:text-slate-400'

const labelCls = 'block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1'

export default function MovimientoIngresoModal({
  isOpen,
  onClose,
  movimientoId = null,
  almacenId,
  catalogos = {},
  initialSire = null,
  onSaved,
  variant = 'inline'
}) {
  const { hasPermission, hasConfig } = usePermission()
  const [activeTab, setActiveTab] = useState('cabecera')
  const [currentId, setCurrentId] = useState(movimientoId)
  const [movimiento, setMovimiento] = useState(null)
  const [items, setItems] = useState([])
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
    tipo_comprobante_id: '01',
    serie: '',
    correlativo: '',
    total: '',
    id_orden_compra: '',
    id_nota_egreso: '',
    observacion: ''
  })

  const soloPrecioVenta = hasConfig('MOV_ALMACEN_SOLO_PRECIO_VENTA')
  const desactivarValMonto = hasConfig('MOV_ALMACEN_DESACTIVAR_VAL_MONTO')
  const canEditCosto = hasPermission('movalmacen.modificar_precio_costo')
  const canEditVenta = hasPermission('movalmacen.modificar_precio_venta')
  const readOnly = movimiento?.estado === 'Procesado' || movimiento?.estado === 'Anulado'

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
    setForm({
      id_proveedor: mov.id_proveedor || '',
      fecha_movimiento: String(mov.fecha_movimiento || '').slice(0, 10) || getTodayStr(),
      tipo_comprobante_id: mov.tipo_comprobante_id || '01',
      serie: mov.serie || '',
      correlativo: mov.correlativo || '',
      total: mov.total ? String(mov.total) : '',
      id_orden_compra: mov.id_orden_compra || '',
      id_nota_egreso: mov.id_nota_egreso || '',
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
        id_proveedor: initialSire?.id_proveedor || '',
        fecha_movimiento: initialSire?.fecha_emision || getTodayStr(),
        tipo_comprobante_id: initialSire?.tipo_comprobante_id || '01',
        serie: initialSire?.serie || '',
        correlativo: initialSire?.correlativo || '',
        total: initialSire?.total ? String(initialSire.total) : '',
        id_orden_compra: '',
        id_nota_egreso: '',
        observacion: initialSire?.glosa || ''
      })
    }
  }, [isOpen, movimientoId, initialSire])

  const docActual = DOCS_INGRESO.find((d) => d.id === form.tipo_comprobante_id)
  const esNotaIngreso = form.tipo_comprobante_id === '52'
  const mostrarTotal = !esNotaIngreso && Boolean(docActual?.typeTotal)

  const tiposPermitidos = useMemo(() => {
    const docId = movimiento?.tipo_comprobante_id || form.tipo_comprobante_id
    return (catalogos.tiposTransaccion || []).filter((t) => {
      if (t.tipo_movimiento !== 1) return false
      const docs = String(t.tipos_comprobante_permitidos || '').split(',').map((s) => s.trim())
      return !docId || docs.includes(docId)
    })
  }, [catalogos.tiposTransaccion, movimiento?.tipo_comprobante_id, form.tipo_comprobante_id])

  useEffect(() => {
    if (tiposPermitidos.length > 0 && !selectedTipoTx) {
      setSelectedTipoTx(tiposPermitidos[0].codigo)
    }
  }, [tiposPermitidos, selectedTipoTx])

  const totalActualCentimos = useMemo(() => {
    return items.reduce((acc, item) => {
      if (String(item.id_tipo_transaccion) === '7') return acc
      const precioCentimos = Math.round(Number(soloPrecioVenta ? item.precio_venta || 0 : item.precio_costo || 0) * 100)
      const cantMilesimas = Math.round(Number(item.cantidad || 0) * 1000)
      return acc + Math.round((cantMilesimas * precioCentimos) / 1000)
    }, 0)
  }, [items, soloPrecioVenta])

  const totalActual = totalActualCentimos / 100
  const totalReferencialCentimos = Math.round(Number(movimiento?.total || form.total || 0) * 100)
  const diferencia = (totalReferencialCentimos - totalActualCentimos) / 100

  const handleSaveCabecera = async () => {
    if (!form.id_proveedor || !form.tipo_comprobante_id || !form.fecha_movimiento) {
      return toast.error('Validación', 'Proveedor, documento y fecha son obligatorios.')
    }
    if (!esNotaIngreso) {
      if (!form.serie.trim() || !/^\d+$/.test(form.correlativo.trim())) {
        return toast.error('Validación', 'Serie y número correlativo numérico son obligatorios.')
      }
    }

    setSaving(true)
    const res = await movalmacenController.createCabecera({
      tipo_movimiento: 1,
      id_almacen_destino: almacenId || undefined,
      id_proveedor: form.id_proveedor,
      tipo_comprobante_id: form.tipo_comprobante_id,
      serie: esNotaIngreso ? null : form.serie.trim().toUpperCase(),
      correlativo: esNotaIngreso ? null : form.correlativo.trim(),
      fecha_movimiento: form.fecha_movimiento,
      total: mostrarTotal ? Number(form.total || 0) : 0,
      id_orden_compra: form.id_orden_compra || null,
      id_nota_egreso: form.id_nota_egreso || null,
      observacion: form.observacion || null,
      skip_sunat_validation: Boolean(initialSire)
    })
    setSaving(false)
    if (!res.success) return toast.error('Error', res.message)

    toast.success('Cabecera registrada', 'Ahora puede agregar los ítems de ingreso.')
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
    if (items.filter((i) => i.presentacion_id === presentacion_id).length >= 2) {
      return toast.error('Límite excedido', 'Un producto solo puede aparecer máximo 2 veces.')
    }
    const res = await movalmacenController.addDetalle(currentId, {
      producto_id,
      presentacion_id,
      id_tipo_transaccion: selectedTipoTx,
      cantidad: cantNum
    })
    if (!res.success) return toast.error('Error', res.message)

    setItems((prev) => [...prev, res.data])
    committedItemsRef.current[res.data.id] = { ...res.data }
    setSelectedProdPres('')
    setSelectedCantidad('1')
  }

  const handleSaveItems = async () => {
    if (saving || items.length === 0) return
    setSaving(true)
    const res = await movalmacenController.bulkUpdateDetalles(
      currentId,
      items.map((i) => ({
        id: i.id,
        cantidad: Number(i.cantidad || 0),
        precio_costo: Number(i.precio_costo || 0),
        precio_venta: Number(i.precio_venta || 0),
        codigo_lote: i.codigo_lote || null,
        fecha_vencimiento: i.fecha_vencimiento ? String(i.fecha_vencimiento).slice(0, 10) : null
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
    const isNumeric = field === 'cantidad' || field === 'precio_costo' || field === 'precio_venta'
    const normalized = isNumeric
      ? Number(rawValue || 0)
      : field === 'fecha_vencimiento'
      ? String(rawValue || '').slice(0, 10)
      : String(rawValue || '').trim().toUpperCase()

    setItems((prev) => prev.map((it) => (it.id === detId ? { ...it, [field]: normalized } : it)))

    const committed = committedItemsRef.current[detId]
    const prevValRaw = committed ? (committed[field] ?? (isNumeric ? 0 : '')) : (isNumeric ? 0 : '')
    const prevVal = field === 'fecha_vencimiento' ? String(prevValRaw || '').slice(0, 10) : prevValRaw
    if (normalized === prevVal) return

    committedItemsRef.current[detId] = { ...(committed || {}), [field]: normalized }
    const prodName = committed?.producto_nombre || items.find((it) => it.id === detId)?.producto_nombre || 'Producto'
    const fieldLabel =
      field === 'cantidad'
        ? `Cantidad (${prevVal} → ${normalized})`
        : field === 'precio_costo'
        ? `P. Costo (S/ ${Number(prevVal || 0).toFixed(2)} → S/ ${Number(normalized || 0).toFixed(2)})`
        : field === 'precio_venta'
        ? `P. Venta (S/ ${Number(prevVal || 0).toFixed(2)} → S/ ${Number(normalized || 0).toFixed(2)})`
        : field === 'fecha_vencimiento'
        ? `F. Vencimiento (${normalized || '-'})`
        : `Lote (${normalized || '-'})`
    toast.info('Cambio confirmado', `${prodName}: ${fieldLabel}`, 1800)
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

  const inputCellCls =
    'w-24 px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-right outline-none focus:ring-1 focus:ring-[#01a59c]'

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        variant={variant}
        title={currentId ? `Ingreso: ${movimiento?.nro_documento_sunat || movimiento?.numero || '...'}` : 'Nuevo Ingreso de Almacén'}
        subtitle={
          currentId
            ? `Estado: ${movimiento?.estado || ''} — Gestión de cabecera e ítems de inventario`
            : 'Registra la cabecera del ingreso y luego agrega los ítems y lotes.'
        }
        size="5xl"
        hideConfirm={hideFooterConfirm}
        confirmText={activeTab === 'cabecera' ? 'Validar movimiento' : 'Guardar cambios'}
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
                <span>2. Items del Ingreso</span>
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
                    label="Proveedor *"
                    disabled={Boolean(currentId)}
                    options={proveedores.map((p) => ({ value: p.id, label: p.razon_social, sublabel: p.ruc }))}
                    value={form.id_proveedor}
                    onChange={(v) => setForm((p) => ({ ...p, id_proveedor: v }))}
                    placeholder="Buscar proveedor por RUC o Razón Social..."
                  />
                </div>
                {!currentId && (
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={() => setShowProveedorModal(true)}
                      className="w-full py-2.5 px-3 rounded-xl bg-[#01a59c] dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-white text-xs font-bold flex items-center justify-center gap-1 hover:bg-teal-100 transition-colors cursor-pointer"
                    >
                      <PlusIcon className="h-4 w-4" /> Nuevo
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  <SearchableSelect
                    label="Documento Asociado *"
                    allowEmpty={false}
                    disabled={Boolean(currentId)}
                    options={DOCS_INGRESO.map((d) => ({ value: d.id, label: d.label }))}
                    value={form.tipo_comprobante_id}
                    onChange={(v) => setForm((p) => ({ ...p, tipo_comprobante_id: v }))}
                  />
                </div>
              </div>

              {!esNotaIngreso && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>Serie *</label>
                    <input
                      type="text"
                      disabled={Boolean(currentId)}
                      value={form.serie}
                      onChange={(e) => setForm((p) => ({ ...p, serie: e.target.value.toUpperCase() }))}
                      placeholder="Ej. F001"
                      className={`${fieldCls} uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Nro. Documento *</label>
                    <input
                      type="text"
                      disabled={Boolean(currentId)}
                      value={form.correlativo}
                      onChange={(e) => setForm((p) => ({ ...p, correlativo: e.target.value.replace(/\D/g, '') }))}
                      placeholder="Ej. 000123"
                      className={fieldCls}
                    />
                  </div>
                  {mostrarTotal && (
                    <div>
                      <label className={labelCls}>Total Referencial (opcional)</label>
                      <input
                        type="number"
                        step="0.01"
                        disabled={Boolean(currentId)}
                        value={form.total}
                        onChange={(e) => setForm((p) => ({ ...p, total: e.target.value }))}
                        placeholder="0.00"
                        className={`${fieldCls} text-right`}
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <SearchableSelect
                    label="Asociar con Orden de Compra"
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
                <div>
                  <SearchableSelect
                    label="Asociar con Nota de Egreso"
                    disabled={Boolean(currentId)}
                    emptyOptionLabel="-- Ninguna --"
                    options={(catalogos.notasEgreso || []).map((ne) => ({
                      value: ne.id,
                      label: ne.nro_documento_sunat || ne.numero
                    }))}
                    value={form.id_nota_egreso}
                    onChange={(v) => setForm((p) => ({ ...p, id_nota_egreso: v }))}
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
              {mostrarTotal && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs items-center">
                  <div>
                    <span className="text-slate-500 block font-semibold">Base de cálculo</span>
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-[#01a59c] dark:bg-teal-950/40 dark:text-teal-300">
                      {soloPrecioVenta ? 'Precio Venta' : 'Precio Costo'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-semibold">Total Referencial</span>
                    <span className="text-base font-black text-slate-800 dark:text-white">S/ {Number(movimiento?.total || 0).toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-semibold">Total Calculado</span>
                    <span className="text-base font-black text-[#01a59c]">S/ {totalActual.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-semibold">Diferencia (Informativa)</span>
                    <span className={`text-base font-black ${Math.abs(diferencia) > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                      S/ {diferencia.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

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
                      options={tiposPermitidos.map((t) => ({ value: t.codigo, label: t.nombre }))}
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
                  <NewButton onClick={handleAddItem} label="Agregar" title="Agregar producto al ingreso" />
                </div>
              )}

              <div className="table-container max-h-[45vh] overflow-auto">
                <table className="w-full text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="px-3 py-2.5 text-left">Producto / Presentación</th>
                      <th className="px-3 py-2.5 text-left">Tipo Transacción</th>
                      <th className="px-3 py-2.5 text-right">Cantidad</th>
                      <th className="px-3 py-2.5 text-left">Cod. Lote</th>
                      <th className="px-3 py-2.5 text-left">F. Vencimiento</th>
                      <th className="px-3 py-2.5 text-right">Porcentaje</th>
                      <th className="px-3 py-2.5 text-right">P. Costo</th>
                      <th className="px-3 py-2.5 text-right">P. Venta</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5 text-right">U. Bruta</th>
                      {!readOnly && <th className="px-3 py-2.5 text-center">Acciones</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                    {items.length === 0 ? (
                      <tr><td colSpan={11} className="px-3 py-8 text-center text-slate-500">Sin ítems agregados.</td></tr>
                    ) : (
                      items.map((item) => {
                        const esBonif = String(item.id_tipo_transaccion) === '7'
                        const pc = Number(item.precio_costo || 0)
                        const pv = Number(item.precio_venta || 0)
                        const cant = Number(item.cantidad || 0)
                        const margen = pc > 0 ? (((pv - pc) / pc) * 100).toFixed(2) : '0.00'
                        const totalLinea = esBonif ? 0 : cant * (soloPrecioVenta ? pv : pc)
                        const utilidad = (pv - pc) * cant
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
                                className={inputCellCls}
                              />
                            </td>
                            <td className="px-3 py-2.5">
                              {(() => {
                                const requiereLote = Boolean(
                                  movimiento?.abastecimiento || item.producto_maneja_lotes || item.producto_maneja_series
                                )
                                return (
                                  <div className="space-y-1">
                                    <input
                                      type="text"
                                      disabled={readOnly}
                                      placeholder={requiereLote ? 'Obligatorio' : 'Opcional'}
                                      value={item.codigo_lote || ''}
                                      onChange={(e) => handleChangeItem(item.id, 'codigo_lote', e.target.value.toUpperCase())}
                                      onBlur={(e) => handleCommitItem(item.id, 'codigo_lote', e.target.value)}
                                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                                      className={`w-28 px-2 py-1 text-xs rounded-lg border bg-white/80 dark:bg-slate-900/80 uppercase ${
                                        requiereLote && !String(item.codigo_lote || '').trim()
                                          ? 'border-amber-400 dark:border-amber-600'
                                          : 'border-slate-200 dark:border-slate-700'
                                      }`}
                                    />
                                    {item.producto_maneja_series && (
                                      <span className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300">
                                        Serie
                                      </span>
                                    )}
                                  </div>
                                )
                              })()}
                            </td>
                            <td className="px-3 py-2.5">
                              <input
                                type="date"
                                aria-label={`F. Vencimiento ${item.producto_nombre || ''}`}
                                disabled={readOnly}
                                value={item.fecha_vencimiento ? String(item.fecha_vencimiento).slice(0, 10) : ''}
                                onChange={(e) => handleChangeItem(item.id, 'fecha_vencimiento', e.target.value)}
                                onBlur={(e) => handleCommitItem(item.id, 'fecha_vencimiento', e.target.value)}
                                className={`w-34 px-2 py-1 text-xs rounded-lg border bg-white/80 dark:bg-slate-900/80 ${
                                  (movimiento?.abastecimiento || item.producto_maneja_lotes) && !item.fecha_vencimiento
                                    ? 'border-amber-400 dark:border-amber-600'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              />
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">{esBonif ? '-' : `${margen}%`}</td>
                            <td className="px-3 py-2.5 text-right">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                disabled={readOnly || !canEditCosto}
                                value={item.precio_costo ?? ''}
                                onChange={(e) => handleChangeItem(item.id, 'precio_costo', e.target.value)}
                                onBlur={(e) => handleCommitItem(item.id, 'precio_costo', e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                                className={inputCellCls}
                              />
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                disabled={readOnly || !canEditVenta}
                                value={item.precio_venta ?? ''}
                                onChange={(e) => handleChangeItem(item.id, 'precio_venta', e.target.value)}
                                onBlur={(e) => handleCommitItem(item.id, 'precio_venta', e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                                className={inputCellCls}
                              />
                            </td>
                            <td className="px-3 py-2.5 text-right font-bold text-slate-800 dark:text-white">{esBonif ? '-' : totalLinea.toFixed(2)}</td>
                            <td className={`px-3 py-2.5 text-right font-bold ${utilidad >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{utilidad.toFixed(2)}</td>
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
