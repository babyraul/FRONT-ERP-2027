import { useState, useEffect, useMemo, useRef } from 'react'
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { SearchButton } from '../../../components/ui/ActionButtons.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { calcularTotalesVenta } from '../../../utils/Operaciones.js'
import { cajaChicaController, createIdempotencyKey } from '../controllers/cajaChicaController.js'
import { proveedorController } from '../../proveedores/controllers/proveedor.js'
import { toast } from '../../../utils/toast.js'

const TIPOS_COMP = [
  { value: '01', label: '01 - Factura' },
  { value: '03', label: '03 - Boleta' },
  { value: '00', label: '00 - Recibo / Ticket' }
]

const emptyItem = () => ({
  concepto: '',
  categoria_id: '',
  tipo_comprobante_id: '',
  serie: '',
  correlativo: '',
  proveedor_id: '',
  proveedor_ruc: '',
  proveedor_nombre: '',
  fecha_comprobante: getTodayStr(),
  subtotal: '',
  igv: '',
  total: '',
  foto_comprobante: '',
  archivo_pdf: '',
  archivo_nombre: '',
  buscandoRuc: false
})

export default function RendirValeModal({ isOpen, onClose, vale, caja = null, onSuccess, variant = 'inline' }) {
  const [categorias, setCategorias] = useState([])
  const [proveedores, setProveedores] = useState([])
  const [items, setItems] = useState([emptyItem()])
  const [observacion, setObservacion] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  useEffect(() => {
    if (!isOpen) return
    idempotencyKeyRef.current = createIdempotencyKey()
    setItems([{ ...emptyItem(), concepto: vale?.concepto || '' }])
    setObservacion('')
    cajaChicaController.listarCategorias({ solo_activas: true }).then((res) => {
      if (res.success) setCategorias(res.data || [])
    })
    proveedorController.getAll().then((res) => {
      if (res.success) setProveedores(res.data || [])
    })
  }, [isOpen, vale])

  const catOptions = useMemo(
    () => categorias.map((c) => ({ value: c.id, label: c.nombre, sublabel: c.requiere_sustento ? 'Exige sustento' : '' })),
    [categorias]
  )

  if (!vale) return null

  const monedaCaja = String(caja?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const minSustento = Number(caja?.monto_minimo_sustento || 0)

  const entregado = Number(vale.monto_entregado || 0)
  const totalRendido = items.reduce((acc, it) => acc + (Number(it.total) || 0), 0)
  const vuelto = totalRendido < entregado ? entregado - totalRendido : 0
  const adicional = totalRendido > entregado ? totalRendido - entregado : 0

  const recalcDesglose = (totalVal, tipoComp) => {
    const num = Number(totalVal || 0)
    if (!Number.isFinite(num) || num <= 0) return { subtotal: '', igv: '' }
    const esGravado = tipoComp === '01' || tipoComp === '03'
    const res = calcularTotalesVenta([
      { cantidad: 1, precio_unitario: num, tipo_afectacion_igv: esGravado ? '10' : '20' }
    ])
    return { subtotal: res.subtotal.toFixed(2), igv: res.igv.toFixed(2) }
  }

  const updateItem = (idx, field, val) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it
        const next = { ...it, [field]: val }
        if (field === 'total' || field === 'tipo_comprobante_id') {
          const calc = recalcDesglose(
            field === 'total' ? val : next.total,
            field === 'tipo_comprobante_id' ? val : next.tipo_comprobante_id
          )
          next.subtotal = calc.subtotal
          next.igv = calc.igv
        }
        return next
      })
    )
  }

  const handleBuscarRucItem = async (idx) => {
    const ruc = String(items[idx]?.proveedor_ruc || '').trim()
    if (!/^\d{11}$/.test(ruc)) {
      toast.error('RUC inválido', 'Ingrese un RUC de 11 dígitos.')
      return
    }
    const localMatch = proveedores.find((p) => String(p.ruc || '').trim() === ruc)
    if (localMatch) {
      const razon = localMatch.razon_social || localMatch.nombre_comercial || ''
      setItems((prev) =>
        prev.map((it, i) => (i === idx ? { ...it, proveedor_id: localMatch.id, proveedor_nombre: razon } : it))
      )
      toast.success('Proveedor registrado encontrado', razon)
      return
    }

    updateItem(idx, 'buscandoRuc', true)
    const res = await cajaChicaController.consultarRuc(ruc)
    const data = res.data
    const razon =
      res.success && data && !data.error
        ? data.name || data.razonSocial || data.razon_social || data.nombre_o_razon_social || data.nombre || ''
        : ''
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              buscandoRuc: false,
              proveedor_id: '',
              proveedor_nombre: razon || it.proveedor_nombre
            }
          : it
      )
    )
    if (razon) toast.success('RUC encontrado en SUNAT', razon)
    else toast.error('No encontrado', res.message || 'No se pudo consultar el RUC en SUNAT.')
  }

  const handleFileItem = (idx, e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Archivo muy pesado', 'El sustento adjunto no debe superar los 2 MB.')
      e.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      setItems((prev) =>
        prev.map((it, i) =>
          i === idx
            ? {
                ...it,
                foto_comprobante: file.type === 'application/pdf' ? '' : dataUrl,
                archivo_pdf: file.type === 'application/pdf' ? dataUrl : '',
                archivo_nombre: file.name
              }
            : it
        )
      )
    }
    reader.readAsDataURL(file)
  }

  const handleConfirm = async () => {
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (!it.concepto.trim()) {
        toast.error('Concepto requerido', `Ingrese el concepto en el gasto #${i + 1}.`)
        return
      }
      const totalNum = Number(it.total || 0)
      if (!Number.isFinite(totalNum) || totalNum <= 0) {
        toast.error('Monto inválido', `El monto del gasto #${i + 1} debe ser mayor a 0.`)
        return
      }
      const cat = categorias.find((c) => c.id === it.categoria_id)
      const exigeSustento = Boolean(cat?.requiere_sustento) || (minSustento > 0 && totalNum >= minSustento)
      const tieneComp = Boolean(it.tipo_comprobante_id && it.serie.trim() && it.correlativo.trim())
      const tieneAdj = Boolean(it.foto_comprobante || it.archivo_pdf)
      if (exigeSustento && !tieneComp && !tieneAdj) {
        toast.error(
          'Sustento obligatorio',
          `El gasto #${i + 1} exige comprobante (tipo, serie, correlativo) o adjunto digital (Foto/PDF).`
        )
        return
      }
    }

    setIsSubmitting(true)
    const res = await cajaChicaController.rendirVale(vale.id, {
      items: items.map((it) => ({
        concepto: it.concepto.trim(),
        categoria_id: it.categoria_id || null,
        tipo_comprobante_id: it.tipo_comprobante_id || null,
        serie: it.serie.trim() || null,
        correlativo: it.correlativo.trim() || null,
        proveedor_id: it.proveedor_id || null,
        proveedor_ruc: it.proveedor_ruc.trim() || null,
        proveedor_nombre: it.proveedor_nombre.trim() || null,
        fecha_comprobante: it.fecha_comprobante || getTodayStr(),
        subtotal: Number(it.subtotal || 0),
        igv: Number(it.igv || 0),
        total: Number(it.total),
        foto_comprobante: it.foto_comprobante || null,
        archivo_pdf: it.archivo_pdf || null
      })),
      observacion: observacion.trim() || null
    }, idempotencyKeyRef.current)
    setIsSubmitting(false)

    if (res.success) {
      idempotencyKeyRef.current = createIdempotencyKey()
      toast.success('Vale rendido', `Se liquidó el vale ${vale.correlativo}.`)
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al rendir vale', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      size="2xl"
      title={`Rendir Vale · ${vale.correlativo}`}
      subtitle={`${vale.beneficiario_nombre} · Entregado: ${simboloMoneda} ${entregado.toFixed(2)}`}
      confirmText="Liquidar Vale"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono">
          <div>
            <span className="text-slate-400 block">Entregado</span>
            <span className="font-bold">
              {simboloMoneda} {entregado.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Rendido</span>
            <span className="font-bold text-rose-600">
              {simboloMoneda} {totalRendido.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">{adicional > 0 ? 'Reembolso Adic.' : 'Vuelto a Caja'}</span>
            <span className={`font-black ${adicional > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {simboloMoneda} {(adicional > 0 ? adicional : vuelto).toFixed(2)}
            </span>
          </div>
        </div>

        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {items.map((it, idx) => {
            const cat = categorias.find((c) => c.id === it.categoria_id)
            const totalItem = Number(it.total || 0)
            const exigeSustento = Boolean(cat?.requiere_sustento) || (minSustento > 0 && totalItem >= minSustento)

            return (
              <div key={idx} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      Comprobante / Gasto #{idx + 1}
                    </span>
                    {exigeSustento && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        Exige sustento
                      </span>
                    )}
                  </div>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={it.concepto}
                      onChange={(e) => updateItem(idx, 'concepto', e.target.value)}
                      placeholder="Concepto del gasto *"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={it.total}
                      onChange={(e) => updateItem(idx, 'total', e.target.value)}
                      placeholder={`Total (${simboloMoneda}) *`}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <SearchableSelect
                    options={catOptions}
                    value={it.categoria_id}
                    onChange={(v) => updateItem(idx, 'categoria_id', v)}
                    placeholder="Categoría..."
                    emptyOptionLabel="-- Sin categoría --"
                  />
                  <SearchableSelect
                    options={TIPOS_COMP}
                    value={it.tipo_comprobante_id}
                    onChange={(v) => updateItem(idx, 'tipo_comprobante_id', v)}
                    placeholder="Tipo doc..."
                    emptyOptionLabel="-- Sin doc --"
                  />
                  <input
                    type="text"
                    value={it.serie}
                    onChange={(e) => updateItem(idx, 'serie', e.target.value.toUpperCase())}
                    placeholder="Serie (F001)"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <input
                    type="text"
                    value={it.correlativo}
                    onChange={(e) => updateItem(idx, 'correlativo', e.target.value)}
                    placeholder="Correlativo"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                  <div className="flex gap-1">
                    <input
                      type="text"
                      maxLength={11}
                      value={it.proveedor_ruc}
                      onChange={(e) => updateItem(idx, 'proveedor_ruc', e.target.value)}
                      placeholder="RUC proveedor"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                    />
                    <SearchButton
                      loading={it.buscandoRuc}
                      onClick={() => handleBuscarRucItem(idx)}
                      title="Buscar RUC en registrados o SUNAT"
                    />
                  </div>
                  <input
                    type="text"
                    value={it.proveedor_nombre}
                    onChange={(e) => updateItem(idx, 'proveedor_nombre', e.target.value)}
                    placeholder="Razón social"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={it.subtotal}
                    onChange={(e) => updateItem(idx, 'subtotal', e.target.value)}
                    placeholder="Subtotal"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={it.igv}
                    onChange={(e) => updateItem(idx, 'igv', e.target.value)}
                    placeholder="IGV"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500">
                    Adjunto: <strong className="text-[#01a59c]">{it.archivo_nombre || 'Ninguno'}</strong>
                  </span>
                  <label className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 font-bold hover:bg-slate-100 cursor-pointer text-[11px]">
                    Adjuntar Foto / PDF
                    <input type="file" accept="image/*,.pdf" onChange={(e) => handleFileItem(idx, e)} className="hidden" />
                  </label>
                </div>
              </div>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, emptyItem()])}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-dashed border-[#01a59c] text-[#01a59c] font-bold hover:bg-teal-50 cursor-pointer"
        >
          <PlusIcon className="h-4 w-4" />
          Agregar otro gasto al vale
        </button>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observación de liquidación</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Detalle de vuelto o cierre del vale..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
