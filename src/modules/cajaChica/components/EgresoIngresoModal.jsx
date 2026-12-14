import { useState, useEffect, useMemo } from 'react'
import { DocumentArrowUpIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { getTodayStr } from '../../../components/ui/DateRangeFilter.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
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

const TIPOS_INGRESO = [
  { value: 'REEMBOLSO', label: 'REEMBOLSO (Reposición de Fondo)' },
  { value: 'DEVOLUCION', label: 'DEVOLUCION (Vuelto / Reintegro)' }
]

const ORIGENES_REPOSICION = [
  { value: 'CAJA_TURNO', label: 'CAJA_TURNO (Caja POS abierta)' },
  { value: 'BANCO', label: 'BANCO (Transferencia / Depósito)' },
  { value: 'EXTERNO', label: 'EXTERNO (Gerencia / Efectivo externo)' }
]

export default function EgresoIngresoModal({ isOpen, onClose, sesion, caja = null, modo = 'EGRESO', onSuccess }) {
  const isEgreso = modo === 'EGRESO'
  const [metodos, setMetodos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [proveedores, setProveedores] = useState([])
  const [bancos, setBancos] = useState([])

  const [tipoIngreso, setTipoIngreso] = useState('REEMBOLSO')
  const [origenReposicion, setOrigenReposicion] = useState('EXTERNO')
  const [total, setTotal] = useState('')
  const [subtotal, setSubtotal] = useState('')
  const [igv, setIgv] = useState('')
  const [concepto, setConcepto] = useState('')
  const [metodoPagoId, setMetodoPagoId] = useState('01')
  const [categoriaId, setCategoriaId] = useState('')
  const [areaDestino, setAreaDestino] = useState('')
  const [fechaComprobante, setFechaComprobante] = useState(getTodayStr)
  const [tipoComprobanteId, setTipoComprobanteId] = useState('')
  const [serie, setSerie] = useState('')
  const [correlativo, setCorrelativo] = useState('')
  const [proveedorId, setProveedorId] = useState('')
  const [proveedorRuc, setProveedorRuc] = useState('')
  const [proveedorNombre, setProveedorNombre] = useState('')
  const [bancoId, setBancoId] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [fotoComprobante, setFotoComprobante] = useState('')
  const [archivoPdf, setArchivoPdf] = useState('')
  const [archivoNombre, setArchivoNombre] = useState('')
  const [observacion, setObservacion] = useState('')
  const [buscandoRuc, setBuscandoRuc] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const saldoActualSesion = sesion
      ? Number(sesion.monto_inicial || 0) + Number(sesion.monto_reembolsado || 0) - Number(sesion.monto_gastado || 0)
      : 0
    const fondoFijo = Number(caja?.monto_fondo_fijo ?? sesion?.monto_fondo_fijo ?? 0)
    const sugerido = !isEgreso && fondoFijo > saldoActualSesion ? (fondoFijo - saldoActualSesion).toFixed(2) : ''

    setTipoIngreso('REEMBOLSO')
    setOrigenReposicion('EXTERNO')
    setTotal(sugerido)
    setSubtotal('')
    setIgv('')
    setConcepto(!isEgreso && sugerido ? 'Reposición de fondo fijo' : '')
    setMetodoPagoId('01')
    setCategoriaId('')
    setAreaDestino('')
    setFechaComprobante(getTodayStr())
    setTipoComprobanteId('')
    setSerie('')
    setCorrelativo('')
    setProveedorId('')
    setProveedorRuc('')
    setProveedorNombre('')
    setBancoId('')
    setNumeroOperacion('')
    setFotoComprobante('')
    setArchivoPdf('')
    setArchivoNombre('')
    setObservacion('')

    tablasFijasService.getTiposMetodoPago().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setMetodos(res.data)
        const ef = res.data.find((m) => String(m.id) === '01' || String(m.id) === '1' || String(m.nombre || '').toUpperCase().includes('EFECTIVO'))
        if (ef) setMetodoPagoId(String(ef.id))
      }
    })
    if (isEgreso) {
      cajaChicaController.listarCategorias().then((res) => {
        if (res.success) setCategorias(res.data || [])
      })
      proveedorController.getAll().then((res) => {
        if (res.success) setProveedores(res.data || [])
      })
    } else {
      cajaChicaController.listarBancos().then((res) => {
        if (res.success) setBancos(res.data || [])
      })
    }
  }, [isOpen, isEgreso, sesion, caja])

  const metodoOptions = useMemo(
    () => metodos.map((m) => ({ value: String(m.id), label: m.nombre })),
    [metodos]
  )
  const categoriaOptions = useMemo(
    () => categorias.map((c) => ({ value: c.id, label: c.nombre, sublabel: c.requiere_sustento ? 'Exige sustento' : '' })),
    [categorias]
  )
  const proveedorOptions = useMemo(
    () => proveedores.map((p) => ({ value: p.id, label: p.razon_social || p.nombre_comercial, sublabel: p.ruc })),
    [proveedores]
  )
  const bancoOptions = useMemo(
    () => bancos.map((b) => ({ value: b.id, label: b.banco, sublabel: `${b.numero_cuenta} (${b.tipo_moneda})` })),
    [bancos]
  )

  if (!sesion) return null

  const totalNum = Number(total || 0)
  const maxGasto = Number(caja?.monto_maximo_gasto || 0)
  const excedeBancarizacion = isEgreso && totalNum >= 2000
  const excedeTopeCaja = isEgreso && maxGasto > 0 && totalNum > maxGasto

  const handleImportXml = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseSunatXmlUbl(text)
      if (parsed.tipo_comprobante_id) setTipoComprobanteId(parsed.tipo_comprobante_id)
      if (parsed.serie) setSerie(parsed.serie)
      if (parsed.correlativo) setCorrelativo(parsed.correlativo)
      if (parsed.fecha_emision) setFechaComprobante(parsed.fecha_emision.slice(0, 10))
      if (parsed.proveedor_ruc) {
        setProveedorRuc(parsed.proveedor_ruc)
        const match = proveedores.find((p) => String(p.ruc) === String(parsed.proveedor_ruc))
        if (match) setProveedorId(match.id)
      }
      if (parsed.proveedor_razon_social) setProveedorNombre(parsed.proveedor_razon_social)
      if (parsed.total_declarado !== null) {
        setTotal(String(parsed.total_declarado.toFixed(2)))
        if (parsed.tipo_comprobante_id === '01') {
          const base = parsed.total_declarado / 1.18
          setSubtotal(base.toFixed(2))
          setIgv((parsed.total_declarado - base).toFixed(2))
        }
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

  const handleBuscarRuc = async () => {
    const ruc = proveedorRuc.trim()
    if (!/^\d{11}$/.test(ruc)) {
      toast.error('RUC inválido', 'Ingrese un RUC de 11 dígitos para consultar.')
      return
    }
    setBuscandoRuc(true)
    const res = await cajaChicaController.consultarRuc(ruc)
    setBuscandoRuc(false)
    if (res.success && res.data) {
      const razon = res.data.razon_social || res.data.nombre_o_razon_social || res.data.nombre || ''
      if (razon) setProveedorNombre(razon)
      toast.success('RUC encontrado', razon || ruc)
    } else {
      toast.error('No encontrado', res.message || 'No se pudo consultar el RUC.')
    }
  }

  const handleTotalChange = (val) => {
    setTotal(val)
    const n = Number(val || 0)
    if (isEgreso && tipoComprobanteId === '01' && n > 0) {
      const sub = n / 1.18
      setSubtotal(sub.toFixed(2))
      setIgv((n - sub).toFixed(2))
    }
  }

  const handleConfirm = async () => {
    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      toast.error('Monto inválido', 'El importe debe ser mayor a S/ 0.00.')
      return
    }
    if (!concepto.trim()) {
      toast.error('Concepto obligatorio', 'Ingrese el motivo o concepto del movimiento.')
      return
    }
    if (!isEgreso && tipoIngreso === 'REEMBOLSO' && origenReposicion === 'BANCO' && (!bancoId || !numeroOperacion.trim())) {
      toast.error('Datos bancarios requeridos', 'Seleccione cuenta bancaria e ingrese N° de operación.')
      return
    }

    setIsSubmitting(true)
    const res = isEgreso
      ? await cajaChicaController.registrarEgreso(sesion.id, {
          total: totalNum,
          subtotal: subtotal ? Number(subtotal) : 0,
          igv: igv ? Number(igv) : 0,
          concepto: concepto.trim(),
          metodo_pago_id: metodoPagoId,
          categoria_id: categoriaId || null,
          area_destino: areaDestino || null,
          fecha_comprobante: fechaComprobante || getTodayStr(),
          tipo_comprobante_id: tipoComprobanteId || null,
          serie: serie.trim() || null,
          correlativo: correlativo.trim() || null,
          proveedor_id: proveedorId || null,
          proveedor_ruc: proveedorRuc.trim() || null,
          proveedor_nombre: proveedorNombre.trim() || null,
          foto_comprobante: fotoComprobante || null,
          archivo_pdf: archivoPdf || null,
          observacion: observacion.trim() || null
        })
      : await cajaChicaController.registrarIngreso(sesion.id, {
          tipo_movimiento: tipoIngreso,
          origen_reposicion: tipoIngreso === 'REEMBOLSO' ? origenReposicion : 'EXTERNO',
          total: totalNum,
          concepto: concepto.trim(),
          metodo_pago_id: origenReposicion === 'CAJA_TURNO' ? '01' : metodoPagoId,
          banco_id: bancoId || null,
          numero_operacion: numeroOperacion.trim() || null,
          observacion: observacion.trim() || null
        })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(isEgreso ? 'Gasto registrado' : 'Ingreso registrado', `Movimiento por S/ ${totalNum.toFixed(2)} guardado.`)
      if (res.data?.alerta_bancarizacion) {
        toast.info('Aviso Bancarización', 'El gasto supera el umbral de bancarización (S/ 2,000 / $500).')
      }
      if (res.data?.alerta_saldo_minimo) {
        toast.info('Saldo bajo en Caja Chica', 'El saldo disponible cayó por debajo del umbral de reposición.')
      }
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al registrar movimiento', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="2xl"
      title={isEgreso ? 'Registrar Gasto / Egreso' : 'Registrar Reposición o Devolución'}
      subtitle={`Sesión: ${sesion.caja_nombre || sesion.id.slice(0, 8)}`}
      confirmText={isEgreso ? 'Registrar Gasto' : 'Registrar Ingreso'}
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        {isEgreso && (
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
        )}

        {excedeBancarizacion && (
          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-800 dark:text-amber-200 font-semibold">
            Advertencia Bancarización (R201): Gastos en efectivo desde S/ 2,000 pueden ser observados o bloqueados según configuración.
          </div>
        )}
        {excedeTopeCaja && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 text-rose-700 dark:text-rose-200 font-semibold">
            El monto excede el tope máximo configurado para esta caja (S/ {maxGasto.toFixed(2)}).
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Monto Total *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={total}
              onChange={(e) => handleTotalChange(e.target.value)}
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-sm"
            />
          </div>
          {isEgreso ? (
            <>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Fecha Comprobante</label>
                <input
                  type="date"
                  value={fechaComprobante}
                  onChange={(e) => setFechaComprobante(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <SearchableSelect
                label="Método de Pago"
                options={metodoOptions}
                value={metodoPagoId}
                onChange={(v) => setMetodoPagoId(v || '01')}
                allowEmpty={false}
              />
            </>
          ) : (
            <>
              <SearchableSelect
                label="Tipo de Ingreso *"
                options={TIPOS_INGRESO}
                value={tipoIngreso}
                onChange={(v) => setTipoIngreso(v || 'REEMBOLSO')}
                allowEmpty={false}
              />
              {tipoIngreso === 'REEMBOLSO' && (
                <SearchableSelect
                  label="Origen Reposición *"
                  options={ORIGENES_REPOSICION}
                  value={origenReposicion}
                  onChange={(v) => setOrigenReposicion(v || 'EXTERNO')}
                  allowEmpty={false}
                />
              )}
            </>
          )}
        </div>

        {isEgreso && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SearchableSelect
              label="Categoría Operativa"
              options={categoriaOptions}
              value={categoriaId}
              onChange={setCategoriaId}
              placeholder="Movilidad, Limpieza, Flete..."
              emptyOptionLabel="-- Sin categoría --"
            />
            <SearchableSelect
              label="Área / Destino (opcional)"
              options={AREAS_DESTINO}
              value={areaDestino}
              onChange={setAreaDestino}
              placeholder="Tienda, Almacén, Delivery..."
              emptyOptionLabel="-- General --"
            />
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Concepto *</label>
          <input
            type="text"
            value={concepto}
            onChange={(e) => setConcepto(e.target.value)}
            placeholder={isEgreso ? 'Ej. Compra de bolsas y útiles de limpieza' : 'Ej. Reposición de fondo fijo'}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>

        {isEgreso ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <SearchableSelect
                label="Tipo Comprobante"
                options={TIPOS_COMPROBANTE}
                value={tipoComprobanteId}
                onChange={setTipoComprobanteId}
                placeholder="Sin comprobante"
                emptyOptionLabel="-- Sin comprobante --"
              />
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Serie</label>
                <input
                  type="text"
                  value={serie}
                  onChange={(e) => setSerie(e.target.value.toUpperCase())}
                  placeholder="F001"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Correlativo</label>
                <input
                  type="text"
                  value={correlativo}
                  onChange={(e) => setCorrelativo(e.target.value)}
                  placeholder="000123"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Subtotal</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={subtotal}
                    onChange={(e) => setSubtotal(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">IGV</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={igv}
                    onChange={(e) => setIgv(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
              <SearchableSelect
                label="Proveedor Registrado"
                options={proveedorOptions}
                value={proveedorId}
                onChange={(id) => {
                  setProveedorId(id)
                  const p = proveedores.find((x) => x.id === id)
                  if (p) {
                    setProveedorRuc(p.ruc || '')
                    setProveedorNombre(p.razon_social || p.nombre_comercial || '')
                  }
                }}
                placeholder="Buscar proveedor..."
                emptyOptionLabel="-- Otro / Libre --"
              />
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">RUC (Consulta SUNAT)</label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={proveedorRuc}
                    onChange={(e) => setProveedorRuc(e.target.value)}
                    placeholder="20..."
                    maxLength={11}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                  <button
                    type="button"
                    disabled={buscandoRuc}
                    onClick={handleBuscarRuc}
                    className="px-2.5 py-2 rounded-xl bg-[#01a59c] text-white hover:bg-[#018e86] cursor-pointer shrink-0"
                    title="Consultar RUC en SUNAT"
                  >
                    <MagnifyingGlassIcon className={`h-4 w-4 ${buscandoRuc ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Razón Social</label>
                <input
                  type="text"
                  value={proveedorNombre}
                  onChange={(e) => setProveedorNombre(e.target.value)}
                  placeholder="Nombre o razón social"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-600 dark:text-slate-300">
                Sustento Digital (Foto / PDF):{' '}
                <strong className="text-[#01a59c]">{archivoNombre || 'Ninguno'}</strong>
              </span>
              <label className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold hover:bg-slate-100 cursor-pointer">
                Adjuntar Imagen / PDF
                <input type="file" accept="image/*,.pdf" onChange={handleFileAdjunto} className="hidden" />
              </label>
            </div>
          </>
        ) : (
          tipoIngreso === 'REEMBOLSO' &&
          origenReposicion === 'BANCO' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <SearchableSelect
                label="Cuenta Bancaria *"
                options={bancoOptions}
                value={bancoId}
                onChange={setBancoId}
                placeholder="Seleccione banco..."
                allowEmpty={false}
              />
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">N° Operación / Voucher *</label>
                <input
                  type="text"
                  value={numeroOperacion}
                  onChange={(e) => setNumeroOperacion(e.target.value)}
                  placeholder="Ej. OP-12345"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                />
              </div>
            </div>
          )
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Observación (opcional)</label>
          <input
            type="text"
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Detalle adicional..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
      </div>
    </Modal>
  )
}
