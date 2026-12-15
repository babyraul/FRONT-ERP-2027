import { useState, useEffect, useMemo, useRef } from 'react'
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DocumentArrowUpIcon,
  PlusIcon,
  XCircleIcon
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { SearchButton } from '../../../components/ui/ActionButtons.jsx'
import CategoriaCajaChicaModal from '../../../modules/manager/components/CategoriaCajaChicaModal.jsx'
import { usePermission } from '../../../hooks/usePermission.js'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { calcularTotalesVenta } from '../../../utils/Operaciones.js'
import { cajaChicaController, createIdempotencyKey } from '../controllers/cajaChicaController.js'
import { proveedorController } from '../../proveedores/controllers/proveedor.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { parseSunatXmlUbl } from '../../../utils/xmlUblParser.js'
import { toast } from '../../../utils/toast.js'

const TIPOS_COMPROBANTE = [
  { value: '01', label: '01 - Factura Electrónica' },
  { value: '03', label: '03 - Boleta de Venta' },
  { value: '00', label: '00 - Recibo / Ticket' }
]

const AREAS_DESTINO = [
  { value: 'Tienda', label: 'Tienda' },
  { value: 'Almacén', label: 'Almacén' },
  { value: 'Delivery', label: 'Delivery' },
  { value: 'Administración', label: 'Administración' },
  { value: 'Operaciones', label: 'Operaciones' },
  { value: 'Otros', label: 'Otros' }
]

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 text-xs'
const LABEL_CLASS = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1'

export default function EgresoModal({
  isOpen,
  onClose,
  sesion,
  caja = null,
  saldosPorMetodo = null,
  puedeVerTotales = true,
  onSuccess,
  variant = 'inline'
}) {
  const { hasPermission } = usePermission()
  const canAdminCat = hasPermission('caja_chica.administrar')
  const [metodos, setMetodos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [proveedores, setProveedores] = useState([])

  const [categoriaId, setCategoriaId] = useState('')
  const [areaDestino, setAreaDestino] = useState('')
  const [total, setTotal] = useState('')
  const [fechaComprobante, setFechaComprobante] = useState(getTodayStr)
  const [metodoPagoId, setMetodoPagoId] = useState('01')
  const [concepto, setConcepto] = useState('')

  const [mostrarComprobante, setMostrarComprobante] = useState(false)
  const [tipoComprobanteId, setTipoComprobanteId] = useState('')
  const [serie, setSerie] = useState('')
  const [correlativo, setCorrelativo] = useState('')
  const [subtotal, setSubtotal] = useState('')
  const [igv, setIgv] = useState('')
  const [proveedorId, setProveedorId] = useState('')
  const [proveedorQuery, setProveedorQuery] = useState('')
  const [proveedorRuc, setProveedorRuc] = useState('')
  const [proveedorNombre, setProveedorNombre] = useState('')
  const [sugerenciasProveedor, setSugerenciasProveedor] = useState([])
  const [showSugerencias, setShowSugerencias] = useState(false)
  const [searchStatus, setSearchStatus] = useState('idle')
  const [proveedorOrigen, setProveedorOrigen] = useState(null)
  const [fotoComprobante, setFotoComprobante] = useState('')
  const [archivoPdf, setArchivoPdf] = useState('')
  const [archivoNombre, setArchivoNombre] = useState('')

  const [observacion, setObservacion] = useState('')
  const [isNuevaCatOpen, setIsNuevaCatOpen] = useState(false)
  const [buscandoRuc, setBuscandoRuc] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const lastSearchedRucRef = useRef('')
  const proveedorContainerRef = useRef(null)
  const xmlOverrideRef = useRef(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  useEffect(() => {
    if (!isOpen) return
    idempotencyKeyRef.current = createIdempotencyKey()
    setCategoriaId('')
    setAreaDestino('')
    setTotal('')
    setFechaComprobante(getTodayStr())
    setMetodoPagoId('01')
    setConcepto('')
    setMostrarComprobante(false)
    setTipoComprobanteId('')
    setSerie('')
    setCorrelativo('')
    setSubtotal('')
    setIgv('')
    setProveedorId('')
    setProveedorQuery('')
    setProveedorRuc('')
    setProveedorNombre('')
    setSugerenciasProveedor([])
    setShowSugerencias(false)
    setSearchStatus('idle')
    setProveedorOrigen(null)
    setFotoComprobante('')
    setArchivoPdf('')
    setArchivoNombre('')
    setObservacion('')
    lastSearchedRucRef.current = ''
    xmlOverrideRef.current = false

    tablasFijasService.getTiposMetodoPago().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        const liquidos = res.data.filter(
          (m) => String(m.id) !== '4' && String(m.nombre || '').toUpperCase() !== 'CREDITO'
        )
        setMetodos(liquidos)
        const ef = liquidos.find(
          (m) => String(m.id) === '1' || String(m.id) === '01' || String(m.nombre || '').toUpperCase().includes('EFECTIVO')
        )
        if (ef) setMetodoPagoId(String(ef.id))
      }
    })
    cajaChicaController.listarCategorias({ solo_activas: true }).then((res) => {
      if (res.success) setCategorias(res.data || [])
    })
    proveedorController.getAll().then((res) => {
      if (res.success) setProveedores(res.data || [])
    })
  }, [isOpen, sesion, caja])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (proveedorContainerRef.current && !proveedorContainerRef.current.contains(e.target)) {
        setShowSugerencias(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const metodoOptions = useMemo(
    () => metodos.map((m) => ({ value: String(m.id), label: m.nombre })),
    [metodos]
  )
  const categoriaOptions = useMemo(
    () => categorias.map((c) => ({ value: c.id, label: c.nombre, sublabel: c.requiere_sustento ? 'Exige sustento' : '' })),
    [categorias]
  )

  const totalNum = Number(total || 0)
  const maxGasto = Number(caja?.monto_maximo_gasto || 0)
  const monedaCaja = String(caja?.moneda_id || 'PEN').toUpperCase()
  const simboloMoneda = monedaCaja === 'USD' ? 'US$' : 'S/'
  const umbralBancarizacion = monedaCaja === 'USD' ? 500 : 2000
  const minSustento = Number(caja?.monto_minimo_sustento || 0)

  const categoriaSel = categorias.find((c) => c.id === categoriaId)
  const requiereSustentoCategoria = Boolean(categoriaSel?.requiere_sustento)
  const requiereSustentoMonto = minSustento > 0 && totalNum >= minSustento
  const sustentoObligatorio = requiereSustentoCategoria || requiereSustentoMonto
  const comprobanteAbierto = sustentoObligatorio || mostrarComprobante

  const tieneComprobante = Boolean(tipoComprobanteId && serie.trim() && correlativo.trim())
  const tieneAdjunto = Boolean(fotoComprobante || archivoPdf)
  const faltaSustentoObligatorio = sustentoObligatorio && !tieneComprobante && !tieneAdjunto
  const excedeBancarizacion = totalNum >= umbralBancarizacion
  const excedeTopeCaja = maxGasto > 0 && totalNum > maxGasto

  const saldosLista = useMemo(
    () => (Array.isArray(saldosPorMetodo) ? saldosPorMetodo : caja?.saldos_por_metodo || []),
    [saldosPorMetodo, caja]
  )
  const metodoNormSel = ['1', '01'].includes(String(metodoPagoId || '1')) ? '1' : String(metodoPagoId || '1')
  const saldoMetodoRow = saldosLista.find((s) => String(s.metodo_pago_id) === metodoNormSel)
  const tieneControlSubSaldo = puedeVerTotales && saldosLista.length > 0
  const subSaldoDisponible = saldoMetodoRow ? Number(saldoMetodoRow.saldo_actual || 0) : 0
  const excedeSubSaldo = tieneControlSubSaldo && totalNum > 0 && totalNum > subSaldoDisponible

  useEffect(() => {
    if (xmlOverrideRef.current) return
    if (!comprobanteAbierto || !Number.isFinite(totalNum) || totalNum <= 0) {
      setSubtotal('')
      setIgv('')
      return
    }
    const esGravado = tipoComprobanteId === '01' || tipoComprobanteId === '03'
    const res = calcularTotalesVenta([
      { cantidad: 1, precio_unitario: totalNum, tipo_afectacion_igv: esGravado ? '10' : '20' }
    ])
    setSubtotal(res.subtotal.toFixed(2))
    setIgv(res.igv.toFixed(2))
  }, [comprobanteAbierto, totalNum, tipoComprobanteId])

  if (!sesion) return null

  const seleccionarProveedorLocal = (p, silent = false) => {
    const rucP = String(p.ruc || '').trim()
    const razonLocal = p.razon_social || p.nombre_comercial || ''
    setProveedorId(p.id)
    setProveedorRuc(rucP)
    setProveedorQuery(rucP || razonLocal)
    setProveedorNombre(razonLocal)
    setSugerenciasProveedor([])
    setShowSugerencias(false)
    setSearchStatus('success')
    setProveedorOrigen('local')
    lastSearchedRucRef.current = rucP
    if (!silent) {
      toast.success('Proveedor registrado encontrado', razonLocal || rucP)
    }
  }

  const buscarProveedorPorRuc = async (rucRaw, force = false) => {
    const ruc = String(rucRaw || '').trim()
    if (!/^\d{11}$/.test(ruc)) {
      if (force) {
        toast.error('RUC inválido', 'Ingrese un RUC de 11 dígitos para consultar en SUNAT o seleccione un proveedor local.')
      }
      return
    }
    if (!force && lastSearchedRucRef.current === ruc) return
    lastSearchedRucRef.current = ruc

    const localMatch = proveedores.find((p) => String(p.ruc || '').trim() === ruc)
    if (localMatch) {
      seleccionarProveedorLocal(localMatch)
      return
    }

    setProveedorId('')
    setProveedorRuc(ruc)
    setBuscandoRuc(true)
    setSearchStatus('searching')
    const res = await cajaChicaController.consultarRuc(ruc)
    setBuscandoRuc(false)
    const data = res.data
    const razon =
      res.success && data && !data.error
        ? data.name || data.razonSocial || data.razon_social || data.nombre_o_razon_social || data.nombre || ''
        : ''

    if (razon) {
      setProveedorQuery(ruc)
      setProveedorNombre(razon)
      setSugerenciasProveedor([])
      setShowSugerencias(false)
      setSearchStatus('success')
      setProveedorOrigen('sunat')
      toast.success('RUC encontrado en SUNAT', razon)
    } else {
      setSearchStatus('not_found')
      setProveedorOrigen(null)
      toast.error('No encontrado', res.message || data?.error || 'No se pudo consultar el RUC en SUNAT.')
    }
  }

  const handleProveedorQueryChange = (val) => {
    setProveedorQuery(val)
    setProveedorId('')
    setProveedorOrigen(null)
    setSearchStatus('idle')
    lastSearchedRucRef.current = ''

    const trimmed = val.trim()
    if (/^\d+$/.test(trimmed)) {
      setProveedorRuc(trimmed.slice(0, 11))
    } else {
      setProveedorRuc('')
    }

    if (trimmed.length >= 2) {
      const qLower = trimmed.toLowerCase()
      const matches = proveedores
        .filter((p) => {
          const rucP = String(p.ruc || '').toLowerCase()
          const rs = String(p.razon_social || '').toLowerCase()
          const nc = String(p.nombre_comercial || '').toLowerCase()
          return rucP.includes(qLower) || rs.includes(qLower) || nc.includes(qLower)
        })
        .slice(0, 8)
      setSugerenciasProveedor(matches)
      setShowSugerencias(matches.length > 0)
    } else {
      setSugerenciasProveedor([])
      setShowSugerencias(false)
    }

    if (/^\d{11}$/.test(trimmed)) {
      buscarProveedorPorRuc(trimmed, false)
    }
  }

  const handleBuscarClick = () => {
    const trimmed = proveedorQuery.trim()
    if (/^\d{11}$/.test(trimmed)) {
      buscarProveedorPorRuc(trimmed, true)
      return
    }
    if (sugerenciasProveedor.length > 0) {
      seleccionarProveedorLocal(sugerenciasProveedor[0])
      return
    }
    toast.error('RUC inválido', 'Ingrese un RUC de 11 dígitos para consultar en SUNAT o seleccione un proveedor local.')
  }

  const handleImportXml = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseSunatXmlUbl(text)
      setMostrarComprobante(true)
      if (parsed.tipo_comprobante_id) setTipoComprobanteId(parsed.tipo_comprobante_id)
      if (parsed.serie) setSerie(parsed.serie.toUpperCase())
      if (parsed.correlativo) setCorrelativo(parsed.correlativo)
      if (parsed.fecha_emision) setFechaComprobante(parsed.fecha_emision.slice(0, 10))
      if (parsed.proveedor_ruc) {
        const rucXml = String(parsed.proveedor_ruc).trim()
        setProveedorRuc(rucXml)
        setProveedorQuery(rucXml)
        lastSearchedRucRef.current = rucXml
        const match = proveedores.find((p) => String(p.ruc || '').trim() === rucXml)
        if (match) {
          setProveedorId(match.id)
          setProveedorNombre(match.razon_social || match.nombre_comercial || parsed.proveedor_razon_social || '')
          setProveedorOrigen('local')
        } else {
          setProveedorId('')
          if (parsed.proveedor_razon_social) setProveedorNombre(parsed.proveedor_razon_social)
          setProveedorOrigen('sunat')
        }
        setSearchStatus('success')
      } else if (parsed.proveedor_razon_social) {
        setProveedorNombre(parsed.proveedor_razon_social)
      }
      if (parsed.total_declarado !== null) {
        setTotal(String(parsed.total_declarado.toFixed(2)))
      }
      if (parsed.subtotal_declarado !== null && parsed.igv_declarado !== null) {
        xmlOverrideRef.current = true
        setSubtotal(String(parsed.subtotal_declarado.toFixed(2)))
        setIgv(String(parsed.igv_declarado.toFixed(2)))
      } else {
        xmlOverrideRef.current = false
      }
      if (!concepto.trim() && parsed.items?.[0]?.descripcion_proveedor) {
        setConcepto(parsed.items[0].descripcion_proveedor.slice(0, 180))
      }
      toast.success('XML UBL 2.1 importado', `${parsed.serie}-${parsed.correlativo} cargado en el formulario.`)
    } catch (err) {
      toast.error('Error al leer XML', err.message)
    } finally {
      e.target.value = ''
    }
  }

  const handleFileAdjunto = (e) => {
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
      if (file.type === 'application/pdf') {
        setArchivoPdf(dataUrl)
        setFotoComprobante('')
      } else {
        setFotoComprobante(dataUrl)
        setArchivoPdf('')
      }
      setArchivoNombre(file.name)
    }
    reader.readAsDataURL(file)
  }

  const handleConfirm = async () => {
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      toast.error('Monto inválido', `El importe debe ser mayor a ${simboloMoneda} 0.00.`)
      return
    }
    if (!concepto.trim()) {
      toast.error('Concepto obligatorio', 'Ingrese el motivo o concepto del gasto.')
      return
    }
    if (sustentoObligatorio && !tieneComprobante && !tieneAdjunto) {
      toast.error(
        'Sustento obligatorio',
        'Complete tipo, serie y correlativo del comprobante o adjunte foto/PDF.'
      )
      return
    }
    if (excedeSubSaldo) {
      toast.error(
        'Sub-saldo insuficiente',
        `El método seleccionado solo dispone de ${simboloMoneda} ${subSaldoDisponible.toFixed(2)}.`
      )
      return
    }

    const payload = {
      total: totalNum,
      subtotal: comprobanteAbierto ? Number(subtotal || 0) : 0,
      igv: comprobanteAbierto ? Number(igv || 0) : 0,
      concepto: concepto.trim(),
      metodo_pago_id: metodoPagoId,
      categoria_id: categoriaId || null,
      area_destino: areaDestino || null,
      fecha_comprobante: fechaComprobante || getTodayStr(),
      tipo_comprobante_id: comprobanteAbierto ? tipoComprobanteId || null : null,
      serie: comprobanteAbierto ? serie.trim() || null : null,
      correlativo: comprobanteAbierto ? correlativo.trim() || null : null,
      proveedor_id: comprobanteAbierto ? proveedorId || null : null,
      proveedor_ruc: comprobanteAbierto ? proveedorRuc.trim() || null : null,
      proveedor_nombre: comprobanteAbierto ? proveedorNombre.trim() || null : null,
      foto_comprobante: comprobanteAbierto ? fotoComprobante || null : null,
      archivo_pdf: comprobanteAbierto ? archivoPdf || null : null,
      observacion: observacion.trim() || null
    }

    setIsSubmitting(true)
    const res = await cajaChicaController.registrarEgreso(sesion.id, payload, idempotencyKeyRef.current)
    setIsSubmitting(false)

    if (res.success) {
      idempotencyKeyRef.current = createIdempotencyKey()
      toast.success('Gasto registrado', `Movimiento por ${simboloMoneda} ${totalNum.toFixed(2)} guardado.`)
      if (res.data?.alerta_bancarizacion) {
        toast.info('Aviso Bancarización', 'El gasto supera el umbral de bancarización (S/ 2,000 / $500).')
      }
      if (res.data?.alerta_saldo_minimo) {
        toast.info('Saldo bajo en Caja Chica', 'El saldo disponible cayó por debajo del umbral de reposición.')
      }
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al registrar gasto', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      size="2xl"
      title="Registrar Gasto / Egreso"
      confirmText="Registrar Gasto"
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        {excedeBancarizacion && (
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-800 dark:text-amber-200 font-semibold">
            Advertencia Bancarización (R201): Gastos en efectivo desde {simboloMoneda}{' '}
            {umbralBancarizacion.toLocaleString('en-US')} pueden ser observados o bloqueados según configuración.
          </div>
        )}
        {excedeTopeCaja && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 text-rose-700 dark:text-rose-200 font-semibold">
            El monto excede el tope máximo configurado para esta caja ({simboloMoneda} {maxGasto.toFixed(2)}).
          </div>
        )}
        {excedeSubSaldo && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 text-rose-700 dark:text-rose-200 font-semibold">
            Saldo insuficiente en el método seleccionado (disponible: {simboloMoneda} {subSaldoDisponible.toFixed(2)}).
          </div>
        )}
        {faltaSustentoObligatorio && (
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-800 dark:text-amber-200 font-semibold">
            Sustento Obligatorio (R90/R201): Complete tipo, serie y correlativo del comprobante o adjunte foto/PDF.
          </div>
        )}

        {/* 1. Categoría Operativa primero (valida requiere_sustento en tiempo real) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Categoría Operativa
              </label>
              {requiereSustentoCategoria && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  Exige sustento
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 min-w-0">
                <SearchableSelect
                  options={categoriaOptions}
                  value={categoriaId}
                  onChange={setCategoriaId}
                  placeholder="Movilidad, Limpieza, Flete..."
                  emptyOptionLabel="-- Sin categoría --"
                />
              </div>
              {canAdminCat && (
                <button
                  type="button"
                  onClick={() => setIsNuevaCatOpen(true)}
                  title="Crear nueva categoría"
                  className="p-2.5 rounded-xl bg-[#01a59c]/10 text-[#01a59c] border-2 border-[#01a59c]/30 hover:bg-[#01a59c] hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <PlusIcon className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <SearchableSelect
            label="Área / Destino (opcional)"
            options={AREAS_DESTINO}
            value={areaDestino}
            onChange={setAreaDestino}
            placeholder="Tienda, Almacén, Delivery..."
            emptyOptionLabel="-- General --"
          />
        </div>

        {/* 2. Monto, Fecha y Método de Pago */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLASS}>Monto Total ({simboloMoneda}) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={total}
              onChange={(e) => {
                xmlOverrideRef.current = false
                setTotal(e.target.value)
              }}
              placeholder="0.00"
              className={`${INPUT_CLASS} font-bold text-sm`}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Fecha Comprobante</label>
            <input
              type="date"
              value={fechaComprobante}
              onChange={(e) => setFechaComprobante(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <SearchableSelect
            label={
              tieneControlSubSaldo
                ? `Método de Pago (Disp: ${simboloMoneda} ${subSaldoDisponible.toFixed(2)})`
                : 'Método de Pago'
            }
            options={metodoOptions}
            value={metodoPagoId}
            onChange={(v) => setMetodoPagoId(v || '1')}
            allowEmpty={false}
          />
        </div>

        {/* 3. Concepto */}
        <div>
          <label className={LABEL_CLASS}>Concepto *</label>
          <input
            type="text"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder="Ej. Compra de bolsas y útiles de limpieza"
            className={INPUT_CLASS}
          />
        </div>

        {/* 4. Desglose de Comprobante y Sustento (obligatorio si requiere_sustento / monto_minimo_sustento; opcional colapsable en caso contrario) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 overflow-visible">
          {sustentoObligatorio ? (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-t-xl bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800">
              <span className="font-bold text-amber-800 dark:text-amber-200">
                Desglose de Comprobante y Sustento
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                Obligatorio
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMostrarComprobante((prev) => !prev)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${comprobanteAbierto ? 'rounded-t-xl' : 'rounded-xl'
                }`}
            >
              <span>
                {comprobanteAbierto
                  ? 'Ocultar comprobante / sustento'
                  : 'Agregar comprobante / sustento (opcional)'}
              </span>
              {comprobanteAbierto ? (
                <ChevronUpIcon className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDownIcon className="h-4 w-4 text-slate-500" />
              )}
            </button>
          )}

          {comprobanteAbierto && (
            <div className="p-3.5 space-y-3 border-t border-slate-200 dark:border-slate-700">
              {/* 4.1 Importar XML UBL */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800">
                <span className="font-semibold text-teal-800 dark:text-teal-300">
                  ¿Tienes el XML electrónico SUNAT? Autocompleta proveedor, montos y comprobante:
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#01a59c] text-white font-bold hover:bg-[#018e86] cursor-pointer">
                  <DocumentArrowUpIcon className="h-4 w-4" />
                  Importar XML UBL 2.1
                  <input type="file" accept=".xml" onChange={handleImportXml} className="hidden" />
                </label>
              </div>

              {/* 4.2 Buscador unificado de Proveedor (local + SUNAT) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div ref={proveedorContainerRef} className="relative">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      RUC o Razón Social (Local / SUNAT)
                    </label>
                    {proveedorOrigen === 'local' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                        Registrado
                      </span>
                    )}
                    {proveedorOrigen === 'sunat' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        SUNAT
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1.5 items-center">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={proveedorQuery}
                        onChange={(e) => handleProveedorQueryChange(e.target.value)}
                        onFocus={() => sugerenciasProveedor.length > 0 && setShowSugerencias(true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleBuscarClick()
                          } else if (e.key === 'Escape') {
                            setShowSugerencias(false)
                          }
                        }}
                        placeholder="Ingrese RUC (11 dígitos) o busque proveedor..."
                        autoComplete="off"
                        className={`${INPUT_CLASS} pr-8`}
                      />
                      <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
                        {buscandoRuc && <ArrowPathIcon className="h-4 w-4 animate-spin text-[#01a59c]" />}
                        {searchStatus === 'success' && !buscandoRuc && (
                          <CheckCircleIcon className="h-4 w-4 text-emerald-500" title="Proveedor verificado" />
                        )}
                        {searchStatus === 'not_found' && !buscandoRuc && (
                          <XCircleIcon className="h-4 w-4 text-rose-500" title="No encontrado" />
                        )}
                      </div>
                    </div>
                    <SearchButton
                      loading={buscandoRuc}
                      onClick={handleBuscarClick}
                      title="Buscar en registrados o SUNAT"
                    />
                  </div>

                  {showSugerencias && sugerenciasProveedor.length > 0 && (
                    <ul className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {sugerenciasProveedor.map((p) => (
                        <li
                          key={p.id}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            seleccionarProveedorLocal(p)
                          }}
                          className="px-3 py-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                              {p.razon_social || p.nombre_comercial}
                            </p>
                            <p className="text-[11px]  text-slate-400 dark:text-slate-500">
                              {p.ruc || 'Sin RUC'}
                            </p>
                          </div>
                          <span className="text-[10px] font-bold text-[#01a59c] bg-teal-50 dark:bg-teal-900/30 px-1.5 py-0.5 rounded shrink-0">
                            Registrado
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <label className={LABEL_CLASS}>Razón Social</label>
                  <input
                    type="text"
                    value={proveedorNombre}
                    onChange={(e) => setProveedorNombre(e.target.value)}
                    placeholder="Nombre o razón social"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* 4.3 Tipo comprobante, Serie, Correlativo */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <SearchableSelect
                  label="Tipo Comprobante"
                  options={TIPOS_COMPROBANTE}
                  value={tipoComprobanteId}
                  onChange={(v) => {
                    xmlOverrideRef.current = false
                    setTipoComprobanteId(v)
                  }}
                  placeholder="Sin comprobante"
                  emptyOptionLabel="-- Sin comprobante --"
                  className="z-30"
                />
                <div>
                  <label className={LABEL_CLASS}>Serie</label>
                  <input
                    type="text"
                    value={serie}
                    onChange={(e) => setSerie(e.target.value.toUpperCase())}
                    placeholder="F001"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Correlativo</label>
                  <input
                    type="text"
                    value={correlativo}
                    onChange={(e) => setCorrelativo(e.target.value)}
                    placeholder="000123"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* 4.4 Subtotal e IGV auto-calculados con Operaciones.js (editables) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className={LABEL_CLASS}>Subtotal (auto-calculado / editable)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={subtotal}
                    onChange={(e) => setSubtotal(e.target.value)}
                    placeholder="0.00"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>IGV 18% (auto-calculado / editable)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={igv}
                    onChange={(e) => setIgv(e.target.value)}
                    placeholder="0.00"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* 4.5 Sustento Digital */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-300">
                  Sustento Digital (Foto / PDF):{' '}
                  <strong className="text-[#01a59c]">{archivoNombre || 'Ninguno'}</strong>
                </span>
                <label className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 font-bold hover:bg-slate-100 cursor-pointer">
                  Adjuntar Imagen / PDF
                  <input type="file" accept="image/*,.pdf" onChange={handleFileAdjunto} className="hidden" />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* 5. Observación */}
        <div>
          <label className={LABEL_CLASS}>Observación (opcional)</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Detalle adicional..."
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {isNuevaCatOpen && (
        <CategoriaCajaChicaModal
          isOpen={isNuevaCatOpen}
          onClose={() => setIsNuevaCatOpen(false)}
          variant="modal"
          onSuccess={async (creada) => {
            const idsPrevios = new Set(categorias.map((c) => c.id))
            const res = await cajaChicaController.listarCategorias({ solo_activas: true })
            if (res.success) {
              const nuevas = res.data || []
              setCategorias(nuevas)
              const seleccionada = creada?.id ? creada : nuevas.find((c) => !idsPrevios.has(c.id))
              if (seleccionada?.id) setCategoriaId(seleccionada.id)
            }
          }}
        />
      )}
    </Modal>
  )
}
