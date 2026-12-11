import { useState, useEffect, useMemo } from 'react'
import {
  DocumentArrowUpIcon,
  PlusIcon,
  TrashIcon,
  BuildingLibraryIcon,
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { proveedorController } from '../../proveedores/controllers/proveedor.js'
import { productoController } from '../../productos/controllers/producto.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { parseSunatXmlUbl } from '../utils/xmlUblParser.js'
import {
  calcularTotalesVenta,
  calcularCronogramaCredito,
  getFechaLimaIso,
} from '../../../utils/Operaciones.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

const inputCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none transition-all'

const DEFAULT_AFECTACIONES = [
  { value: '10', label: '10 - Gravado Oneroso (18%)' },
  { value: '20', label: '20 - Exonerado Oneroso (0%)' },
  { value: '30', label: '30 - Inafecto Oneroso (0%)' },
  { value: '11', label: '11 - Gravado Retiro / Gratuito' },
]

export default function CompraFormModal({
  isOpen,
  onClose,
  compraEdit = null,
  sireInicial = null,
  catalogos = { bancos: [], detracciones: [] },
  onSuccess,
}) {
  const { hasPermission } = usePermission()
  const canCajaTurno = hasPermission('cuepagar.pagar_desde_caja_turno')

  const [proveedores, setProveedores] = useState([])
  const [productos, setProductos] = useState([])
  const [tiposComprobante, setTiposComprobante] = useState([])
  const [tiposMoneda, setTiposMoneda] = useState([])
  const [tiposMetodoPago, setTiposMetodoPago] = useState([])
  const [tiposAfectacion, setTiposAfectacion] = useState([])
  const [tipoCambioDefault, setTipoCambioDefault] = useState(3.75)

  // Cabecera
  const [esFormal, setEsFormal] = useState(true)
  const [tipoOrigen, setTipoOrigen] = useState('MANUAL')
  const [sireId, setSireId] = useState(null)
  const [proveedorId, setProveedorId] = useState('')
  const [tipoComprobanteId, setTipoComprobanteId] = useState('01')
  const [serie, setSerie] = useState('')
  const [correlativo, setCorrelativo] = useState('')
  const [fechaEmision, setFechaEmision] = useState(getFechaLimaIso())
  const [fechaVencimiento, setFechaVencimiento] = useState(getFechaLimaIso())
  const [idMoneda, setIdMoneda] = useState('PEN')
  const [tipoCambio, setTipoCambio] = useState('1')
  const [montoFlete, setMontoFlete] = useState('0')
  const [totalDeclarado, setTotalDeclarado] = useState('')
  const [observacion, setObservacion] = useState('')
  const [archivoXml, setArchivoXml] = useState(null)
  const [archivoPdf, setArchivoPdf] = useState('')

  // Detracción
  const [aplicaDetraccion, setAplicaDetraccion] = useState(false)
  const [codigoDetraccion, setCodigoDetraccion] = useState('')

  // Pago / CxP
  const [tipoPago, setTipoPago] = useState('12')
  const [metodoPagoId, setMetodoPagoId] = useState('1')
  const [origenFondo, setOrigenFondo] = useState('BANCO')
  const [bancoId, setBancoId] = useState('')
  const [crearNuevoBanco, setCrearNuevoBanco] = useState(false)
  const [nuevoBancoNombre, setNuevoBancoNombre] = useState('')
  const [nuevoBancoCuenta, setNuevoBancoCuenta] = useState('')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [cantCuotas, setCantCuotas] = useState('1')
  const [cantDias, setCantDias] = useState('30')

  // Selector rápido de ítems
  const [selProdPres, setSelProdPres] = useState('')
  const [selCant, setSelCant] = useState('1')
  const [selPrecio, setSelPrecio] = useState('0')
  const [items, setItems] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    let mounted = true

    Promise.all([
      proveedorController.getAll({ activo: true }),
      productoController.getAll({ limit: 400 }),
      tablasFijasService.getTiposComprobante(),
      tablasFijasService.getTiposMoneda(),
      tablasFijasService.getTiposMetodoPago(),
      tablasFijasService.getTiposAfectacionIgv(),
      tablasFijasService.getTiposCambio(),
    ]).then(([resProv, resProd, resComp, resMon, resMet, resAf, resTc]) => {
      if (!mounted) return
      if (resProv.success) setProveedores(resProv.data || [])
      if (resProd.success) {
        // R51: Excluir combos estrictamente
        setProductos((resProd.data || []).filter((p) => !p.es_combo))
      }
      if (resComp.success) setTiposComprobante(resComp.data || [])
      if (resMon.success) setTiposMoneda(resMon.data || [])
      if (resMet.success) {
        setTiposMetodoPago(
          (resMet.data || []).filter(
            (m) => String(m.id) !== '4' && !String(m.nombre || '').toUpperCase().includes('CREDITO')
          )
        )
      }
      if (resAf.success) setTiposAfectacion(resAf.data || [])
      if (resTc.success && Array.isArray(resTc.data) && resTc.data.length > 0) {
        const ultimoTc = Number(resTc.data[0]?.venta || resTc.data[0]?.compra || 3.75)
        if (ultimoTc > 0) setTipoCambioDefault(ultimoTc)
      }
    })

    return () => {
      mounted = false
    }
  }, [isOpen])

  // Inicializar formulario según modo (Nuevo / Editar / Convertir SIRE)
  useEffect(() => {
    if (!isOpen) return
    setSelProdPres('')
    setSelCant('1')
    setSelPrecio('0')
    setCrearNuevoBanco(false)
    setNuevoBancoNombre('')
    setNuevoBancoCuenta('')

    if (compraEdit) {
      setEsFormal(Boolean(compraEdit.es_formal))
      setTipoOrigen(compraEdit.tipo_origen || 'MANUAL')
      setSireId(compraEdit.sire_id || null)
      setProveedorId(compraEdit.id_proveedor || '')
      setTipoComprobanteId(compraEdit.tipo_comprobante_id || '01')
      setSerie(compraEdit.serie || '')
      setCorrelativo(compraEdit.correlativo || '')
      setFechaEmision(String(compraEdit.fecha_emision || getFechaLimaIso()).slice(0, 10))
      setFechaVencimiento(String(compraEdit.fecha_vencimiento || compraEdit.fecha_emision || getFechaLimaIso()).slice(0, 10))
      setIdMoneda(compraEdit.id_moneda || 'PEN')
      setTipoCambio(String(compraEdit.tipo_cambio || 1))
      setMontoFlete(String(compraEdit.monto_flete || 0))
      setTotalDeclarado('')
      setObservacion(compraEdit.observacion || '')
      setArchivoXml(compraEdit.archivo_xml || null)
      setArchivoPdf(compraEdit.archivo_pdf || '')
      setAplicaDetraccion(Boolean(compraEdit.aplica_detraccion))
      setCodigoDetraccion(compraEdit.codigo_detraccion || '')
      setTipoPago(String(compraEdit.tipo_pago || '6'))
      setOrigenFondo('BANCO')
      setBancoId('')
      setNumeroOperacion('')
      setCantCuotas('1')
      setCantDias('30')

      if (Array.isArray(compraEdit.detalles)) {
        setItems(
          compraEdit.detalles.map((d) => ({
            producto_id: d.producto_id,
            presentacion_id: d.presentacion_id || null,
            nombre: d.producto_nombre || d.descripcion_proveedor || 'Producto',
            presentacion_nombre: d.presentacion_nombre || '',
            tipo_afectacion_igv_id: d.tipo_afectacion_igv_id || '10',
            es_bonificacion: Boolean(d.es_bonificacion),
            cantidad: String(d.cantidad || 1),
            precio_unitario: String(d.precio_unitario || 0),
            descripcion_proveedor: d.descripcion_proveedor || '',
            codigo_sku_proveedor: d.codigo_sku_proveedor || '',
          }))
        )
      } else {
        comprasController.obtenerPorId(compraEdit.id).then((res) => {
          if (res.success && Array.isArray(res.data?.detalles)) {
            setItems(
              res.data.detalles.map((d) => ({
                producto_id: d.producto_id,
                presentacion_id: d.presentacion_id || null,
                nombre: d.producto_nombre || d.descripcion_proveedor || 'Producto',
                presentacion_nombre: d.presentacion_nombre || '',
                tipo_afectacion_igv_id: d.tipo_afectacion_igv_id || '10',
                es_bonificacion: Boolean(d.es_bonificacion),
                cantidad: String(d.cantidad || 1),
                precio_unitario: String(d.precio_unitario || 0),
                descripcion_proveedor: d.descripcion_proveedor || '',
                codigo_sku_proveedor: d.codigo_sku_proveedor || '',
              }))
            )
          }
        })
      }
      return
    }

    if (sireInicial) {
      const provMatch = proveedores.find((p) => p.ruc === sireInicial.proveedor_ruc)
      setEsFormal(true)
      setTipoOrigen('SIRE')
      setSireId(sireInicial.id)
      setProveedorId(provMatch?.id || '')
      setTipoComprobanteId(sireInicial.tipo_comprobante || '01')
      setSerie(sireInicial.serie || '')
      setCorrelativo(sireInicial.correlativo || '')
      setFechaEmision(String(sireInicial.fecha_emision || getFechaLimaIso()).slice(0, 10))
      setFechaVencimiento(String(sireInicial.fecha_vencimiento || sireInicial.fecha_emision || getFechaLimaIso()).slice(0, 10))
      setIdMoneda(sireInicial.moneda || 'PEN')
      setTipoCambio(sireInicial.moneda && sireInicial.moneda !== 'PEN' ? String(tipoCambioDefault) : '1')
      setMontoFlete('0')
      setTotalDeclarado(sireInicial.monto_total ? String(Number(sireInicial.monto_total).toFixed(2)) : '')
      setObservacion(`Conversión desde SIRE ${sireInicial.periodo || ''}`.trim())
      setArchivoXml(null)
      setArchivoPdf('')
      setAplicaDetraccion(Boolean(sireInicial.aplica_detraccion))
      setCodigoDetraccion('')
      setTipoPago('6')
      setOrigenFondo('BANCO')
      setBancoId('')
      setNumeroOperacion('')
      setCantCuotas('1')
      setCantDias('30')
      setItems([])
      return
    }

    // Nueva compra en blanco
    setEsFormal(true)
    setTipoOrigen('MANUAL')
    setSireId(null)
    setProveedorId('')
    setTipoComprobanteId('01')
    setSerie('')
    setCorrelativo('')
    setFechaEmision(getFechaLimaIso())
    setFechaVencimiento(getFechaLimaIso())
    setIdMoneda('PEN')
    setTipoCambio('1')
    setMontoFlete('0')
    setTotalDeclarado('')
    setObservacion('')
    setArchivoXml(null)
    setArchivoPdf('')
    setAplicaDetraccion(false)
    setCodigoDetraccion('')
    setTipoPago('6')
    setMetodoPagoId('1')
    setOrigenFondo('BANCO')
    setBancoId('')
    setNumeroOperacion('')
    setCantCuotas('1')
    setCantDias('30')
    setItems([])
  }, [isOpen, compraEdit, sireInicial])

  // Si llega sireInicial antes de que carguen proveedores, intentar empatar proveedor por RUC al llegar
  useEffect(() => {
    if (isOpen && sireInicial && !proveedorId && proveedores.length > 0) {
      const m = proveedores.find((p) => p.ruc === sireInicial.proveedor_ruc)
      if (m) setProveedorId(m.id)
    }
  }, [isOpen, sireInicial, proveedorId, proveedores])

  // Opciones de selector
  const proveedorOptions = useMemo(
    () =>
      proveedores.map((p) => ({
        value: p.id,
        label: p.razon_social,
        sublabel: p.ruc,
      })),
    [proveedores]
  )

  const prodPresOptions = useMemo(() => {
    const opts = []
    productos.forEach((p) => {
      const presList = Array.isArray(p.presentaciones) && p.presentaciones.length > 0 ? p.presentaciones : [{ id: null, nombre: 'Unidad', precio_costo: 0, multiplica_por: 1 }]
      presList.forEach((pres) => {
        opts.push({
          value: `${p.id}::${pres.id || ''}`,
          label: `${p.nombre} — ${pres.nombre || 'Base'}`,
          sublabel: pres.cod_barra || p.codigo || '',
          producto: p,
          presentacion: pres,
        })
      })
    })
    return opts
  }, [productos])

  const comprobanteOptions = useMemo(() => {
    const allowed = esFormal ? ['01', '03', '07', '08', '00'] : ['00', 'VL', '52', '03']
    const base = tiposComprobante
      .filter((t) => allowed.includes(String(t.id)))
      .map((t) => ({ value: String(t.id), label: `${t.id} - ${t.descripcion}` }))
    if (base.length > 0) return base
    return esFormal
      ? [
          { value: '01', label: '01 - Factura' },
          { value: '03', label: '03 - Boleta de Venta' },
        ]
      : [{ value: '00', label: '00 - Nota / Ticket Informal' }]
  }, [tiposComprobante, esFormal])

  const monedaOptions = useMemo(() => {
    if (tiposMoneda.length > 0) {
      return tiposMoneda.map((m) => ({
        value: String(m.iso || m.id).toUpperCase(),
        label: `${String(m.iso || m.id).toUpperCase()} - ${m.descripcion}`,
      }))
    }
    return [
      { value: 'PEN', label: 'PEN - Soles' },
      { value: 'USD', label: 'USD - Dólares Americanos' },
    ]
  }, [tiposMoneda])

  const afectacionOptions = useMemo(() => {
    if (tiposAfectacion.length > 0) {
      return tiposAfectacion.map((a) => ({
        value: String(a.codigo),
        label: `${a.codigo} - ${a.descripcion}`,
      }))
    }
    return DEFAULT_AFECTACIONES
  }, [tiposAfectacion])

  const detraccionOptions = useMemo(
    () =>
      (catalogos?.detracciones || []).map((d) => ({
        value: d.codigo,
        label: `${d.codigo} - ${d.descripcion}`,
        sublabel: `${Number(d.porcentaje || 0)}%`,
        porcentaje: Number(d.porcentaje || 0),
      })),
    [catalogos?.detracciones]
  )

  const bancoOptions = useMemo(
    () =>
      (catalogos?.bancos || []).map((b) => ({
        value: b.id,
        label: `${b.banco} (${b.tipo_moneda || 'PEN'})`,
        sublabel: b.numero_cuenta,
      })),
    [catalogos?.bancos]
  )

  const metodoPagoOptions = useMemo(
    () =>
      tiposMetodoPago.map((m) => ({
        value: String(m.id),
        label: m.nombre,
      })),
    [tiposMetodoPago]
  )

  const origenFondoOptions = useMemo(() => {
    const opts = [
      { value: 'BANCO', label: 'Banco / Transferencia / Depósito' },
      { value: 'CAJA_CHICA', label: 'Caja Chica' },
    ]
    if (canCajaTurno) {
      opts.push({ value: 'CAJA_TURNO', label: 'Caja Turno POS' })
    }
    opts.push({ value: 'OTRO', label: 'Otro / Fondo Gerencia' })
    return opts
  }, [canCajaTurno])

  // Cálculo fiscal vivo homologado con backend Operaciones.js
  const totales = useMemo(
    () =>
      calcularTotalesVenta(
        items.map((it) => ({
          cantidad: Number(it.cantidad || 0),
          precio_unitario: Number(it.precio_unitario || 0),
          tipo_afectacion_igv: it.tipo_afectacion_igv_id || '10',
          es_gratuito: Boolean(it.es_bonificacion),
        }))
      ),
    [items]
  )

  const totalDeclaradoNum = totalDeclarado !== '' ? Number(totalDeclarado) : null
  const ajusteRedondeo =
    totalDeclaradoNum !== null && Number.isFinite(totalDeclaradoNum)
      ? Number((totalDeclaradoNum - totales.total).toFixed(2))
      : 0
  const totalFinal =
    totalDeclaradoNum !== null && Number.isFinite(totalDeclaradoNum) ? totalDeclaradoNum : totales.total

  const detSeleccionada = detraccionOptions.find((d) => d.value === codigoDetraccion)
  const montoDetraccion =
    aplicaDetraccion && detSeleccionada
      ? Number(((totalFinal * detSeleccionada.porcentaje) / 100).toFixed(2))
      : 0
  const netoCxp = Number(Math.max(0, totalFinal - montoDetraccion).toFixed(2))

  const previewCredito = useMemo(() => {
    if (tipoPago !== '6' || netoCxp <= 0) return null
    return calcularCronogramaCredito({
      totalVisual: netoCxp,
      cantDiasCredito: Number(cantDias || 30),
      cantCuotas: Number(cantCuotas || 1),
      fechaEmision,
    })
  }, [tipoPago, netoCxp, cantDias, cantCuotas, fechaEmision])

  const handleSelectProdPres = (val) => {
    setSelProdPres(val || '')
    const found = prodPresOptions.find((o) => o.value === val)
    if (found) {
      setSelPrecio(String(Number(found.presentacion?.precio_costo || 0)))
    }
  }

  const handleAgregarItem = () => {
    if (!selProdPres) {
      toast.warning('Seleccione producto', 'Elija un producto y presentación antes de agregar.')
      return
    }
    const found = prodPresOptions.find((o) => o.value === selProdPres)
    if (!found) return
    const cant = Number(selCant)
    const precio = Number(selPrecio)
    if (!Number.isFinite(cant) || cant <= 0) {
      toast.warning('Cantidad inválida', 'La cantidad debe ser mayor a 0.')
      return
    }
    if (!Number.isFinite(precio) || precio < 0) {
      toast.warning('Precio inválido', 'El precio unitario no puede ser negativo.')
      return
    }

    setItems((prev) => [
      ...prev,
      {
        producto_id: found.producto.id,
        presentacion_id: found.presentacion?.id || null,
        nombre: found.producto.nombre,
        presentacion_nombre: found.presentacion?.nombre || '',
        tipo_afectacion_igv_id: found.producto.tipo_tributo || '10',
        es_bonificacion: false,
        cantidad: String(cant),
        precio_unitario: String(precio),
        descripcion_proveedor: '',
        codigo_sku_proveedor: '',
      },
    ])
    setSelProdPres('')
    setSelCant('1')
    setSelPrecio('0')
  }

  const handleImportXml = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const xmlText = await file.text()
      const parsed = parseSunatXmlUbl(xmlText)
      setEsFormal(true)
      setTipoOrigen('XML')
      setArchivoXml(file.name)
      if (parsed.tipo_comprobante_id) setTipoComprobanteId(parsed.tipo_comprobante_id)
      if (parsed.serie) setSerie(parsed.serie)
      if (parsed.correlativo) setCorrelativo(parsed.correlativo)
      if (parsed.fecha_emision) setFechaEmision(parsed.fecha_emision)
      if (parsed.fecha_vencimiento) setFechaVencimiento(parsed.fecha_vencimiento)
      if (parsed.id_moneda) {
        setIdMoneda(parsed.id_moneda)
        setTipoCambio(parsed.id_moneda !== 'PEN' ? String(tipoCambioDefault) : '1')
      }
      if (parsed.total_declarado !== null) {
        setTotalDeclarado(String(parsed.total_declarado.toFixed(2)))
      }

      if (parsed.proveedor_ruc) {
        const prov = proveedores.find((p) => p.ruc === parsed.proveedor_ruc)
        if (prov) setProveedorId(prov.id)
      }

      // Auto-emparejar ítems con catálogo local por SKU/código/nombre
      const mapped = parsed.items.map((xmlItem) => {
        const sku = String(xmlItem.codigo_sku_proveedor || '').trim().toLowerCase()
        const desc = String(xmlItem.descripcion_proveedor || '').trim().toLowerCase()
        const prodMatch = productos.find((p) => {
          if (sku && (String(p.codigo || '').toLowerCase() === sku || String(p.codigo_barra || '').toLowerCase() === sku)) {
            return true
          }
          if (desc && p.nombre.toLowerCase() === desc) return true
          return false
        })
        const presMatch = prodMatch?.presentaciones?.[0]
        return {
          producto_id: prodMatch?.id || '',
          presentacion_id: presMatch?.id || null,
          nombre: prodMatch?.nombre || xmlItem.descripcion_proveedor || 'Sin emparejar',
          presentacion_nombre: presMatch?.nombre || '',
          tipo_afectacion_igv_id: xmlItem.tipo_afectacion_igv_id || '10',
          es_bonificacion: Boolean(xmlItem.es_bonificacion),
          cantidad: String(xmlItem.cantidad || 1),
          precio_unitario: String(xmlItem.precio_unitario || 0),
          descripcion_proveedor: xmlItem.descripcion_proveedor || '',
          codigo_sku_proveedor: xmlItem.codigo_sku_proveedor || '',
        }
      })

      setItems(mapped)
      toast.success(
        'XML UBL 2.1 importado',
        `${parsed.serie}-${parsed.correlativo} · ${mapped.length} ítems cargados. Verifique el emparejamiento de productos.`
      )
    } catch (err) {
      toast.error('Error al leer XML', err.message)
    } finally {
      e.target.value = ''
    }
  }

  const handleSubmit = async () => {
    if (!proveedorId) {
      toast.warning('Proveedor obligatorio', 'Seleccione un proveedor.')
      return
    }
    if (!serie.trim() || !correlativo.trim()) {
      toast.warning('Documento obligatorio', 'Ingrese serie y correlativo del comprobante.')
      return
    }
    if (idMoneda !== 'PEN' && (!Number.isFinite(Number(tipoCambio)) || Number(tipoCambio) <= 0)) {
      toast.warning('Tipo de cambio requerido (R71)', `Ingrese tipo de cambio > 0 para ${idMoneda}.`)
      return
    }
    if (items.length === 0) {
      toast.warning('Sin ítems', 'Agregue al menos un ítem de compra.')
      return
    }
    const sinProducto = items.find((i) => !i.producto_id)
    if (sinProducto) {
      toast.warning(
        'Producto sin emparejar',
        `Asigne un producto interno al ítem "${sinProducto.descripcion_proveedor || sinProducto.nombre}".`
      )
      return
    }
    if (Math.abs(ajusteRedondeo) > 0.05) {
      toast.warning('Tolerancia excedida (R88)', 'La diferencia contra el total declarado supera ± S/ 0.05.')
      return
    }
    if (aplicaDetraccion && !codigoDetraccion) {
      toast.warning('Detracción requerida (R70)', 'Seleccione el código de detracción.')
      return
    }
    if (tipoPago === '12' && netoCxp > 0 && origenFondo === 'BANCO') {
      if (!crearNuevoBanco && !bancoId) {
        toast.warning('Banco obligatorio (R85)', 'Seleccione una cuenta bancaria o cree una nueva.')
        return
      }
      if (crearNuevoBanco && (!nuevoBancoNombre.trim() || !nuevoBancoCuenta.trim())) {
        toast.warning('Nuevo banco incompleto', 'Ingrese banco y número de cuenta.')
        return
      }
      if (!numeroOperacion.trim()) {
        toast.warning('N° Operación obligatorio (R85)', 'Ingrese el número de operación / voucher.')
        return
      }
    }

    const payload = {
      id_proveedor: proveedorId,
      tipo_comprobante_id: tipoComprobanteId,
      serie: serie.trim().toUpperCase(),
      correlativo: correlativo.trim(),
      id_moneda: idMoneda,
      tipo_cambio: idMoneda === 'PEN' ? 1 : Number(tipoCambio),
      fecha_emision: fechaEmision,
      fecha_vencimiento: fechaVencimiento || fechaEmision,
      monto_flete: Number(montoFlete || 0),
      total_declarado: totalDeclaradoNum !== null && Number.isFinite(totalDeclaradoNum) ? totalDeclaradoNum : undefined,
      tipo_pago: tipoPago,
      metodo_pago_id: metodoPagoId,
      origen_fondo: origenFondo,
      banco_id: crearNuevoBanco ? null : bancoId || null,
      nuevo_banco:
        crearNuevoBanco && nuevoBancoNombre.trim() && nuevoBancoCuenta.trim()
          ? {
              banco: nuevoBancoNombre.trim(),
              numero_cuenta: nuevoBancoCuenta.trim(),
              tipo_moneda: idMoneda,
            }
          : null,
      numero_operacion: numeroOperacion.trim() || null,
      cant_cuotas: Number(cantCuotas || 1),
      cant_dias: Number(cantDias || 0),
      aplica_detraccion: aplicaDetraccion,
      codigo_detraccion: aplicaDetraccion ? codigoDetraccion : null,
      monto_detraccion: aplicaDetraccion ? montoDetraccion : 0,
      es_formal: esFormal,
      tipo_origen: tipoOrigen,
      sire_id: sireId,
      archivo_xml: archivoXml,
      archivo_pdf: archivoPdf.trim() || null,
      observacion: observacion.trim() || null,
      items: items.map((it) => ({
        producto_id: it.producto_id,
        presentacion_id: it.presentacion_id || null,
        tipo_afectacion_igv_id: it.tipo_afectacion_igv_id || '10',
        es_bonificacion: Boolean(it.es_bonificacion),
        cantidad: Number(it.cantidad),
        precio_unitario: Boolean(it.es_bonificacion) ? 0 : Number(it.precio_unitario || 0),
        descripcion_proveedor: it.descripcion_proveedor || null,
        codigo_sku_proveedor: it.codigo_sku_proveedor || null,
      })),
    }

    setIsSubmitting(true)
    const res = compraEdit
      ? await comprasController.editar(compraEdit.id, payload)
      : await comprasController.crear(payload)
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        compraEdit ? 'Compra actualizada' : 'Compra registrada',
        res.data?.alerta_sire || `Comprobante ${payload.serie}-${payload.correlativo} guardado.`
      )
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('Error al guardar compra', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="inline"
      title={compraEdit ? `Editar Compra ${compraEdit.serie}-${compraEdit.correlativo}` : 'Registrar Compra'}
      subtitle={
        sireInicial
          ? `Conversión directa desde SIRE ${sireInicial.periodo} (${sireInicial.serie}-${sireInicial.correlativo})`
          : 'Comprobantes formales (XML/SIRE/Manual) o compras informales con generación de CxP'
      }
      confirmText={compraEdit ? 'Guardar Cambios' : 'Registrar Compra'}
      onConfirm={handleSubmit}
      isProcessing={isSubmitting}
      extraHeader={
        !compraEdit && (
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-900/30 border border-[#01a59c]/40 text-[#01a59c] text-xs font-bold cursor-pointer hover:bg-teal-100/70 transition-colors">
            <DocumentArrowUpIcon className="h-4 w-4" />
            Importar XML UBL
            <input type="file" accept=".xml" onChange={handleImportXml} className="hidden" />
          </label>
        )
      }
    >
      <div className="space-y-6">
        {/* Sección 1: Cabecera del Comprobante */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-4 flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEsFormal(true)
                  setTipoComprobanteId('01')
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  esFormal
                    ? 'bg-[#01a59c] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Compra Formal SUNAT
              </button>
              <button
                type="button"
                onClick={() => {
                  setEsFormal(false)
                  setTipoComprobanteId('00')
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  !esFormal
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Compra Informal / Ticket
              </button>
            </div>
            <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              Origen: {tipoOrigen}
            </span>
          </div>

          <div className="md:col-span-2">
            <SearchableSelect
              label="Proveedor *"
              options={proveedorOptions}
              value={proveedorId}
              onChange={(val) => setProveedorId(val || '')}
              allowEmpty={false}
              placeholder="Buscar proveedor por razón social o RUC..."
            />
          </div>

          <SearchableSelect
            label="Tipo Comprobante *"
            options={comprobanteOptions}
            value={tipoComprobanteId}
            onChange={(val) => setTipoComprobanteId(val || '01')}
            allowEmpty={false}
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Serie *</label>
              <input
                type="text"
                value={serie}
                onChange={(e) => setSerie(e.target.value.toUpperCase())}
                className={inputCls}
                placeholder={esFormal ? 'F001' : 'NV01'}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Correlativo *</label>
              <input
                type="text"
                value={correlativo}
                onChange={(e) => setCorrelativo(e.target.value)}
                className={inputCls}
                placeholder="000123"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Fecha Emisión *</label>
            <input
              type="date"
              value={fechaEmision}
              onChange={(e) => setFechaEmision(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Fecha Vencimiento</label>
            <input
              type="date"
              value={fechaVencimiento}
              onChange={(e) => setFechaVencimiento(e.target.value)}
              className={inputCls}
            />
          </div>

          <SearchableSelect
            label="Moneda *"
            options={monedaOptions}
            value={idMoneda}
            onChange={(val) => {
              const m = val || 'PEN'
              setIdMoneda(m)
              setTipoCambio(m === 'PEN' ? '1' : String(tipoCambioDefault))
            }}
            allowEmpty={false}
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                Tipo Cambio {idMoneda !== 'PEN' && '*'}
              </label>
              <input
                type="number"
                step="0.001"
                disabled={idMoneda === 'PEN'}
                value={tipoCambio}
                onChange={(e) => setTipoCambio(e.target.value)}
                className={`${inputCls} disabled:opacity-60`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Flete (Prorrateo)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={montoFlete}
                onChange={(e) => setMontoFlete(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Sección 2: Agregador Rápido e Ítems */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end p-3 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
            <div className="md:col-span-6">
              <SearchableSelect
                label="Agregar Producto (excluye combos R51)"
                options={prodPresOptions}
                value={selProdPres}
                onChange={handleSelectProdPres}
                placeholder="Buscar producto o código de barras..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Cantidad</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={selCant}
                onChange={(e) => setSelCant(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">P. Unit. (c/IGV)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={selPrecio}
                onChange={(e) => setSelPrecio(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleAgregarItem}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#01a59c] hover:bg-[#018e86] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <PlusIcon className="h-4 w-4" />
                Agregar
              </button>
            </div>
          </div>

          <div className="table-container overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="table-thead">
                <tr>
                  <th className="px-3 py-2.5">Producto</th>
                  <th className="px-3 py-2.5 w-48">Afectación IGV</th>
                  <th className="px-3 py-2.5 text-center w-20">Bonif.</th>
                  <th className="px-3 py-2.5 text-right w-24">Cant.</th>
                  <th className="px-3 py-2.5 text-right w-28">P. Unit.</th>
                  <th className="px-3 py-2.5 text-right w-24">Total</th>
                  <th className="px-3 py-2.5 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                      Agregue ítems manualmente o importe un comprobante XML UBL 2.1.
                    </td>
                  </tr>
                ) : (
                  items.map((it, idx) => {
                    const lineTotal = it.es_bonificacion
                      ? 0
                      : Number(it.cantidad || 0) * Number(it.precio_unitario || 0)
                    return (
                      <tr key={idx}>
                        <td className="px-3 py-2">
                          {it.producto_id ? (
                            <div>
                              <div className="font-semibold text-slate-800 dark:text-slate-100">
                                {it.nombre}
                              </div>
                              {it.presentacion_nombre && (
                                <div className="text-[11px] text-slate-500">{it.presentacion_nombre}</div>
                              )}
                              {it.descripcion_proveedor && (
                                <div className="text-[10px] text-slate-400">XML: {it.descripcion_proveedor}</div>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="text-[11px] font-bold text-amber-600">
                                Emparejar: {it.descripcion_proveedor || it.nombre}
                              </div>
                              <SearchableSelect
                                options={prodPresOptions}
                                value=""
                                onChange={(val) => {
                                  const f = prodPresOptions.find((o) => o.value === val)
                                  if (!f) return
                                  setItems((prev) =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? {
                                            ...row,
                                            producto_id: f.producto.id,
                                            presentacion_id: f.presentacion?.id || null,
                                            nombre: f.producto.nombre,
                                            presentacion_nombre: f.presentacion?.nombre || '',
                                          }
                                        : row
                                    )
                                  )
                                }}
                                placeholder="Seleccionar producto interno..."
                              />
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <SearchableSelect
                            options={afectacionOptions}
                            value={it.tipo_afectacion_igv_id}
                            onChange={(val) =>
                              setItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, tipo_afectacion_igv_id: val || '10' } : row
                                )
                              )
                            }
                            allowEmpty={false}
                          />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(it.es_bonificacion)}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, es_bonificacion: e.target.checked } : row
                                )
                              )
                            }
                            title="Bonificación gratuita (R87: no suma a total ni CxP)"
                            className="accent-[#01a59c] cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={it.cantidad}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, cantidad: e.target.value } : row))
                              )
                            }
                            className={`${inputCls} text-right font-mono py-1.5`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            disabled={Boolean(it.es_bonificacion)}
                            value={it.es_bonificacion ? '0' : it.precio_unitario}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, precio_unitario: e.target.value } : row
                                )
                              )
                            }
                            className={`${inputCls} text-right font-mono py-1.5 disabled:opacity-50`}
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">
                          {lineTotal.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 hover:bg-red-100 cursor-pointer"
                            title="Quitar ítem"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sección 3: Resumen Fiscal, Detracción SPOT y Condición de Pago */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Detracción + Pago CxP */}
          <div className="space-y-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30">
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aplicaDetraccion}
                  onChange={(e) => setAplicaDetraccion(e.target.checked)}
                  className="accent-[#01a59c]"
                />
                Aplica Detracción SPOT Perú (R70)
              </label>
              {aplicaDetraccion && (
                <span className="text-xs font-mono font-bold text-amber-600">
                  Detracción: {idMoneda} {montoDetraccion.toFixed(2)}
                </span>
              )}
            </div>

            {aplicaDetraccion && (
              <SearchableSelect
                label="Código de Detracción *"
                options={detraccionOptions}
                value={codigoDetraccion}
                onChange={(val) => setCodigoDetraccion(val || '')}
                allowEmpty={false}
                placeholder="Buscar código SPOT..."
              />
            )}

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-700">
              <SearchableSelect
                label="Condición de Pago *"
                options={[
                  { value: '6', label: 'Crédito (CxP en Cuotas)' },
                  { value: '12', label: 'Contado (Liquidación Inmediata)' },
                ]}
                value={tipoPago}
                onChange={(val) => setTipoPago(val || '6')}
                allowEmpty={false}
              />

              {tipoPago === '12' ? (
                <SearchableSelect
                  label="Método de Pago"
                  options={metodoPagoOptions}
                  value={metodoPagoId}
                  onChange={(val) => setMetodoPagoId(val || '1')}
                  allowEmpty={false}
                />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Cuotas</label>
                    <input
                      type="number"
                      min="1"
                      value={cantCuotas}
                      onChange={(e) => setCantCuotas(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Días Plazo</label>
                    <input
                      type="number"
                      min="1"
                      value={cantDias}
                      onChange={(e) => setCantDias(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>

            {tipoPago === '12' && netoCxp > 0 && (
              <div className="space-y-3">
                <SearchableSelect
                  label="Origen del Egreso (Tesorería R85) *"
                  options={origenFondoOptions}
                  value={origenFondo}
                  onChange={(val) => setOrigenFondo(val || 'BANCO')}
                  allowEmpty={false}
                />

                {origenFondo === 'BANCO' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Cuenta Bancaria *
                      </span>
                      <button
                        type="button"
                        onClick={() => setCrearNuevoBanco((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#01a59c] hover:underline cursor-pointer"
                      >
                        <BuildingLibraryIcon className="h-3.5 w-3.5" />
                        {crearNuevoBanco ? 'Usar existente' : 'Crear banco nuevo'}
                      </button>
                    </div>
                    {!crearNuevoBanco ? (
                      <SearchableSelect
                        options={bancoOptions}
                        value={bancoId}
                        onChange={(val) => setBancoId(val || '')}
                        allowEmpty={false}
                        placeholder="Seleccionar cuenta bancaria..."
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Banco (ej. BCP)"
                          value={nuevoBancoNombre}
                          onChange={(e) => setNuevoBancoNombre(e.target.value)}
                          className={inputCls}
                        />
                        <input
                          type="text"
                          placeholder="Número de cuenta"
                          value={nuevoBancoCuenta}
                          onChange={(e) => setNuevoBancoCuenta(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        N° Operación / Voucher *
                      </label>
                      <input
                        type="text"
                        value={numeroOperacion}
                        onChange={(e) => setNumeroOperacion(e.target.value)}
                        className={inputCls}
                        placeholder="Ej: OP-994821"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {tipoPago === '6' && previewCredito?.valid && (
              <div className="text-[11px] text-slate-500 space-y-1">
                <div className="font-bold text-slate-700 dark:text-slate-300">
                  Cronograma CxP ({previewCredito.cuotas.length} cuota(s), vence {previewCredito.fecha_vencimiento}):
                </div>
                <div className="flex flex-wrap gap-2">
                  {previewCredito.cuotas.slice(0, 4).map((q) => (
                    <span key={q.numero_cuota} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">
                      #{q.numero_cuota}: {q.fecha_programada} ({idMoneda} {q.monto.toFixed(2)})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Totales y Tolerancia */}
          <div className="space-y-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Total Declarado XML/Doc (Opcional R88)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={totalDeclarado}
                  onChange={(e) => setTotalDeclarado(e.target.value)}
                  className={`${inputCls} font-mono`}
                  placeholder={totales.total.toFixed(2)}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Sustento / Adjunto URL (Opcional)
                </label>
                <input
                  type="text"
                  value={archivoPdf}
                  onChange={(e) => setArchivoPdf(e.target.value)}
                  className={inputCls}
                  placeholder="URL foto/PDF del comprobante"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Observación</label>
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                className={inputCls}
                placeholder="Notas comerciales o referencia de guía..."
              />
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5 font-mono">
              <div className="flex justify-between text-slate-500">
                <span>Op. Gravada:</span>
                <span>{idMoneda} {totales.gravado.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Exonerada / Inafecta:</span>
                <span>{idMoneda} {(totales.exonerado + totales.inafecto).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Gratuitas / Bonificaciones (R87):</span>
                <span>{idMoneda} {totales.gratuito.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>IGV (18%):</span>
                <span>{idMoneda} {totales.igv.toFixed(2)}</span>
              </div>
              {totalDeclaradoNum !== null && ajusteRedondeo !== 0 && (
                <div className={`flex justify-between ${Math.abs(ajusteRedondeo) > 0.05 ? 'text-rose-600 font-bold' : 'text-amber-600'}`}>
                  <span>Ajuste Redondeo (máx ±0.05):</span>
                  <span>{ajusteRedondeo > 0 ? `+${ajusteRedondeo.toFixed(2)}` : ajusteRedondeo.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-slate-700">
                <span>TOTAL COMPRA:</span>
                <span>{idMoneda} {totalFinal.toFixed(2)}</span>
              </div>
              {aplicaDetraccion && (
                <div className="flex justify-between text-sm font-black text-[#01a59c]">
                  <span>NETO A CUENTA POR PAGAR:</span>
                  <span>{idMoneda} {netoCxp.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
