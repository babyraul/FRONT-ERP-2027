import { useState, useEffect, useMemo, useRef } from 'react'
import {
  DocumentArrowUpIcon,
  TrashIcon,
  CheckBadgeIcon,
  XMarkIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import ProveedorSearchInput from './ProveedorSearchInput.jsx'
import { comprasController } from '../controllers/comprasController.js'
import { proveedorController } from '../../proveedores/controllers/proveedor.js'
import { productoController } from '../../productos/controllers/producto.js'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { parseSunatXmlUbl } from '../utils/xmlUblParser.js'
import {
  buscarSugerenciasProducto,
  normalizarTextoProducto,
} from '../utils/productMatcher.js'
import {
  calcularTotalesVenta,
  getFechaLimaIso,
} from '../../../utils/Operaciones.js'
import { usePermission } from '../../../hooks/usePermission.js'
import { toast } from '../../../utils/toast.js'

const inputCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 outline-none transition-all'

const compactInputCls =
  'w-full px-2.5 py-1.5 bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:border-[#01a59c] rounded-lg text-xs font-semibold text-slate-900 dark:text-white outline-none transition-all'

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
  catalogos = { detracciones: [] },
  onSuccess,
}) {
  const { hasPermission } = usePermission()
  const canInsertaPVenta =
    hasPermission('listcompras.inserta_p_venta') ||
    hasPermission('compras.inserta_p_venta') ||
    hasPermission('INSERTA_P_VENTA')

  const [proveedores, setProveedores] = useState([])
  const [productos, setProductos] = useState([])
  const [tiposComprobante, setTiposComprobante] = useState([])
  const [tiposMoneda, setTiposMoneda] = useState([])
  const [tiposAfectacion, setTiposAfectacion] = useState([])
  const [tipoCambioDefault, setTipoCambioDefault] = useState(3.75)

  // Cabecera
  const [esFormal, setEsFormal] = useState(true)
  const [tipoOrigen, setTipoOrigen] = useState('MANUAL')
  const [sireId, setSireId] = useState(null)
  const [proveedorSeleccionado, setProveedorSeleccionado] = useState(null)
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

  // Selector rápido de ítems
  const [selProdPres, setSelProdPres] = useState('')
  const [items, setItems] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isParsingPdf, setIsParsingPdf] = useState(false)
  const [parsingPdfName, setParsingPdfName] = useState('')

  useEffect(() => {
    if (!isOpen) return
    let mounted = true

    Promise.all([
      proveedorController.getAll({ activo: true }),
      productoController.getAll({ limit: 400 }),
      tablasFijasService.getTiposComprobante(),
      tablasFijasService.getTiposMoneda(),
      tablasFijasService.getTiposAfectacionIgv(),
      tablasFijasService.getTiposCambio(),
    ]).then(([resProv, resProd, resComp, resMon, resAf, resTc]) => {
      if (!mounted) return
      if (resProv.success) setProveedores(resProv.data || [])
      if (resProd.success) {
        // R51: Excluir combos estrictamente
        setProductos((resProd.data || []).filter((p) => !p.es_combo))
      }
      if (resComp.success) setTiposComprobante(resComp.data || [])
      if (resMon.success) setTiposMoneda(resMon.data || [])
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

  const proveedoresRef = useRef(proveedores)
  const tipoCambioDefaultRef = useRef(tipoCambioDefault)
  useEffect(() => {
    proveedoresRef.current = proveedores
    tipoCambioDefaultRef.current = tipoCambioDefault
  }, [proveedores, tipoCambioDefault])

  // Inicializar formulario según modo (Nuevo / Editar / Convertir SIRE)
  useEffect(() => {
    if (!isOpen) return
    setSelProdPres('')

    if (compraEdit) {
      setEsFormal(Boolean(compraEdit.es_formal))
      setTipoOrigen(compraEdit.tipo_origen || 'MANUAL')
      setSireId(compraEdit.sire_id || null)
      const provMatchEdit = proveedoresRef.current.find((p) => String(p.id) === String(compraEdit.id_proveedor))
      setProveedorSeleccionado(
        provMatchEdit
          ? { ...provMatchEdit, isNuevo: false, source: 'local' }
          : compraEdit.id_proveedor
            ? {
              id: compraEdit.id_proveedor,
              ruc: compraEdit.proveedor_ruc || '',
              razon_social: compraEdit.proveedor_razon_social || '',
              isNuevo: false,
              source: 'local',
            }
            : null
      )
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
            precio_venta: String(Number(d.precio_venta || 0)),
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
                precio_venta: String(Number(d.precio_venta || 0)),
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
      const provMatch = proveedoresRef.current.find((p) => p.ruc === sireInicial.proveedor_ruc)
      setEsFormal(true)
      setTipoOrigen('SIRE')
      setSireId(sireInicial.id)
      if (provMatch) {
        setProveedorSeleccionado({ ...provMatch, isNuevo: false, source: 'local' })
      } else if (sireInicial.proveedor_ruc) {
        setProveedorSeleccionado({
          id: `temp_${sireInicial.proveedor_ruc}`,
          ruc: sireInicial.proveedor_ruc,
          razon_social: sireInicial.proveedor_nombre || `PROVEEDOR ${sireInicial.proveedor_ruc}`,
          isNuevo: true,
          source: 'externo',
        })
      } else {
        setProveedorSeleccionado(null)
      }
      setTipoComprobanteId(sireInicial.tipo_comprobante || '01')
      setSerie(sireInicial.serie || '')
      setCorrelativo(sireInicial.correlativo || '')
      setFechaEmision(String(sireInicial.fecha_emision || getFechaLimaIso()).slice(0, 10))
      setFechaVencimiento(String(sireInicial.fecha_vencimiento || sireInicial.fecha_emision || getFechaLimaIso()).slice(0, 10))
      setIdMoneda(sireInicial.moneda || 'PEN')
      setTipoCambio(sireInicial.moneda && sireInicial.moneda !== 'PEN' ? String(tipoCambioDefaultRef.current) : '1')
      setMontoFlete('0')
      setTotalDeclarado(sireInicial.monto_total ? String(Number(sireInicial.monto_total).toFixed(2)) : '')
      setObservacion(`Conversión desde SIRE ${sireInicial.periodo || ''}`.trim())
      setArchivoXml(sireInicial.archivo_xml || null)
      setArchivoPdf(sireInicial.archivo_pdf || '')
      setAplicaDetraccion(Boolean(sireInicial.aplica_detraccion))
      setCodigoDetraccion('')

      if (sireInicial.xmlContent) {
        try {
          const parsed = parseSunatXmlUbl(sireInicial.xmlContent)
          const mapped = (parsed.items || []).map((xmlItem) => {
            const sku = String(xmlItem.codigo_sku_proveedor || '').trim().toLowerCase()
            const desc = String(xmlItem.descripcion_proveedor || '').trim().toLowerCase()
            const prodMatch = productos.find((p) => {
              if (sku) {
                const tokensClave = String(p.palabra_clave || '')
                  .split(',')
                  .map((t) => t.trim().toLowerCase())
                  .filter(Boolean)
                if (
                  String(p.codigo || '').toLowerCase() === sku ||
                  String(p.codigo_barra || '').toLowerCase() === sku ||
                  tokensClave.includes(sku)
                ) {
                  return true
                }
              }
              return Boolean(desc && p.nombre?.toLowerCase() === desc)
            })
            const presMatch = prodMatch?.presentaciones?.[0] || null
            const sugerencias = !prodMatch
              ? buscarSugerenciasProducto(xmlItem.descripcion_proveedor, prodPresOptions, 3)
              : []

            return {
              producto_id: prodMatch?.id || '',
              presentacion_id: presMatch?.id || null,
              nombre: prodMatch?.nombre || xmlItem.descripcion_proveedor || 'Sin emparejar',
              presentacion_nombre: presMatch?.nombre || '',
              tipo_afectacion_igv_id: xmlItem.tipo_afectacion_igv_id || '10',
              es_bonificacion: Boolean(xmlItem.es_bonificacion),
              cantidad: String(xmlItem.cantidad || 1),
              precio_unitario: String(xmlItem.precio_unitario || 0),
              precio_venta: presMatch ? String(Number(presMatch.precio_venta || 0)) : '',
              descripcion_proveedor: xmlItem.descripcion_proveedor || '',
              codigo_sku_proveedor: xmlItem.codigo_sku_proveedor || '',
              sugerencias,
            }
          })
          setItems(mapped)
        } catch {
          setItems([])
        }
      } else {
        setItems([])
      }
      return
    }

    // Nueva compra en blanco
    setEsFormal(true)
    setTipoOrigen('MANUAL')
    setSireId(null)
    setProveedorSeleccionado(null)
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
    setItems([])
  }, [isOpen, compraEdit, sireInicial])

  // Si llega sireInicial antes de que carguen proveedores, intentar empatar proveedor por RUC al llegar
  useEffect(() => {
    if (isOpen && sireInicial && proveedores.length > 0 && (!proveedorSeleccionado || proveedorSeleccionado.isNuevo)) {
      const m = proveedores.find((p) => p.ruc === sireInicial.proveedor_ruc)
      if (m) setProveedorSeleccionado({ ...m, isNuevo: false, source: 'local' })
    }
  }, [isOpen, sireInicial, proveedorSeleccionado, proveedores])

  const prodPresOptions = useMemo(() => {
    const opts = []
    productos.forEach((p) => {
      const presList = Array.isArray(p.presentaciones) && p.presentaciones.length > 0 ? p.presentaciones : [{ id: null, nombre: 'PRINCIPAL', precio_costo: 0, multiplica_por: 1 }]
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

  const handleSelectProdPres = (val) => {
    if (!val) return
    const found = prodPresOptions.find((o) => o.value === val)
    if (!found) return
    const precioDefault = Number(found.presentacion?.precio_costo || 0)
    const precioVentaDefault = Number(found.presentacion?.precio_venta || 0)
    setItems((prev) => [
      ...prev,
      {
        producto_id: found.producto.id,
        presentacion_id: found.presentacion?.id || null,
        nombre: found.producto.nombre,
        presentacion_nombre: found.presentacion?.nombre || '',
        tipo_afectacion_igv_id: found.producto.tipo_tributo || '10',
        es_bonificacion: false,
        cantidad: '1',
        precio_unitario: String(precioDefault),
        precio_venta: String(precioVentaDefault),
        descripcion_proveedor: '',
        codigo_sku_proveedor: '',
      },
    ])
    setSelProdPres('')
  }

  const handleDesvincularArchivo = () => {
    const hoy = getFechaLimaIso()
    setEsFormal(true)
    setTipoOrigen('MANUAL')
    setSireId(null)
    setProveedorSeleccionado(null)
    setTipoComprobanteId('01')
    setSerie('')
    setCorrelativo('')
    setFechaEmision(hoy)
    setFechaVencimiento(hoy)
    setIdMoneda('PEN')
    setTipoCambio('1')
    setMontoFlete('0')
    setTotalDeclarado('')
    setObservacion('')
    setArchivoXml(null)
    setArchivoPdf('')
    setAplicaDetraccion(false)
    setCodigoDetraccion('')
    setSelProdPres('')
    setItems([])
    toast.info('Documento desvinculado', 'Se limpió el formulario. Puede importar otro XML/PDF o registrar manualmente.')
  }

  const leerArchivoComoBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = String(reader.result || '')
        const base64 = result.includes(',') ? result.split(',')[1] : result
        resolve(base64)
      }
      reader.onerror = () => reject(new Error('No se pudo leer el archivo PDF seleccionado'))
      reader.readAsDataURL(file)
    })

  const aplicarDocumentoParseado = async (parsed, { origen, nombreArchivo }) => {
    setEsFormal(true)
    setTipoOrigen(origen)
    if (origen === 'PDF') {
      setArchivoPdf(nombreArchivo)
      setArchivoXml(null)
    } else {
      setArchivoXml(nombreArchivo)
      setArchivoPdf('')
    }

    if (parsed.tipo_comprobante_id) setTipoComprobanteId(parsed.tipo_comprobante_id)
    if (parsed.serie) setSerie(parsed.serie)
    if (parsed.correlativo) setCorrelativo(parsed.correlativo)
    if (parsed.fecha_emision) setFechaEmision(parsed.fecha_emision)
    if (parsed.fecha_vencimiento) setFechaVencimiento(parsed.fecha_vencimiento)
    if (parsed.id_moneda) {
      setIdMoneda(parsed.id_moneda)
      setTipoCambio(parsed.id_moneda !== 'PEN' ? String(tipoCambioDefault) : '1')
    }
    if (parsed.total_declarado !== null && parsed.total_declarado !== undefined) {
      setTotalDeclarado(String(Number(parsed.total_declarado).toFixed(2)))
    }

    let homologacionesProv = []
    if (parsed.proveedor_ruc) {
      const prov = proveedores.find((p) => p.ruc === parsed.proveedor_ruc)
      if (prov) {
        setProveedorSeleccionado({ ...prov, isNuevo: false, source: 'local' })
        const resHom = await comprasController.obtenerHomologacionProveedor(prov.id)
        if (resHom.success && Array.isArray(resHom.data)) {
          homologacionesProv = resHom.data
        }
      } else if (/^\d{11}$/.test(String(parsed.proveedor_ruc).trim())) {
        const rucDoc = String(parsed.proveedor_ruc).trim()
        const resSunat = await proveedorController.consultarRuc(rucDoc)
        const d = resSunat.success ? resSunat.data : null
        setProveedorSeleccionado({
          id: `temp_${rucDoc}`,
          ruc: d?.doc_number || rucDoc,
          razon_social:
            d?.name ||
            d?.razon_social ||
            d?.razonSocial ||
            parsed.proveedor_razon_social ||
            parsed.proveedor_nombre ||
            `PROVEEDOR ${rucDoc}`,
          direccion: d?.address || d?.direccion_completa || d?.direccion || '',
          ubigeo: d?.ubigeo || null,
          estado_sunat: d?.status || d?.estado || null,
          condicion_sunat: d?.condition || d?.condicion || null,
          source: 'externo',
          isNuevo: true,
        })
      }
    }

    // Auto-emparejar ítems: 1) Homologación proveedor, 2) Exacto catálogo, 3) Sugerencias fuzzy
    const parsedItems = Array.isArray(parsed.items) ? parsed.items : []
    const mapped = parsedItems.map((docItem) => {
      const sku = String(docItem.codigo_sku_proveedor || '').trim().toLowerCase()
      const desc = String(docItem.descripcion_proveedor || '').trim().toLowerCase()
      const descNorm = normalizarTextoProducto(docItem.descripcion_proveedor || '')

      // Nivel 1 (Capa 2): Memoria proveedor + SKU / descripción previa
      let prodMatch = null
      let presMatch = null
      const homMatch = homologacionesProv.find((h) => {
        const hSku = String(h.codigo_sku_proveedor || '').trim().toLowerCase()
        const hDesc = normalizarTextoProducto(h.descripcion_proveedor || '')
        if (sku && hSku && hSku === sku) return true
        if (descNorm && hDesc && hDesc === descNorm) return true
        return false
      })
      if (homMatch) {
        prodMatch = productos.find((p) => String(p.id) === String(homMatch.producto_id)) || null
        if (prodMatch) {
          presMatch =
            (homMatch.presentacion_id &&
              prodMatch.presentaciones?.find((pr) => String(pr.id) === String(homMatch.presentacion_id))) ||
            prodMatch.presentaciones?.[0] ||
            null
        }
      }

      // Nivel 2: Coincidencia exacta en catálogo local
      if (!prodMatch) {
        prodMatch = productos.find((p) => {
          if (sku) {
            const tokensClave = String(p.palabra_clave || '')
              .split(',')
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean)
            if (
              String(p.codigo || '').toLowerCase() === sku ||
              String(p.codigo_barra || '').toLowerCase() === sku ||
              tokensClave.includes(sku)
            ) {
              return true
            }
          }
          if (desc && p.nombre.toLowerCase() === desc) return true
          return false
        })
        presMatch = prodMatch?.presentaciones?.[0] || null
      }

      // Nivel 3 (Capa 1): Sugerencias por similitud cuando queda sin emparejar
      const sugerencias = !prodMatch
        ? buscarSugerenciasProducto(docItem.descripcion_proveedor, prodPresOptions, 3)
        : []

      return {
        producto_id: prodMatch?.id || '',
        presentacion_id: presMatch?.id || null,
        nombre: prodMatch?.nombre || docItem.descripcion_proveedor || 'Sin emparejar',
        presentacion_nombre: presMatch?.nombre || '',
        tipo_afectacion_igv_id: docItem.tipo_afectacion_igv_id || '10',
        es_bonificacion: Boolean(docItem.es_bonificacion),
        cantidad: String(docItem.cantidad || 1),
        precio_unitario: String(docItem.precio_unitario || 0),
        precio_venta: presMatch ? String(Number(presMatch.precio_venta || 0)) : '',
        descripcion_proveedor: docItem.descripcion_proveedor || '',
        codigo_sku_proveedor: docItem.codigo_sku_proveedor || '',
        sugerencias,
      }
    })

    setItems(mapped)
    toast.success(
      origen === 'PDF' ? 'PDF analizado con IA' : 'XML UBL 2.1 importado',
      `${parsed.serie || 'S/N'}-${parsed.correlativo || 'S/N'} · ${mapped.length} ítems cargados. Verifique el emparejamiento de productos.`
    )
  }

  const handleImportArchivo = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fileNameLower = String(file.name || '').toLowerCase()
    const isPdf = file.type === 'application/pdf' || fileNameLower.endsWith('.pdf')

    try {
      if (isPdf) {
        if (file.size > 10 * 1024 * 1024) {
          toast.warning('Archivo muy grande', 'El PDF no debe superar los 10 MB.')
          return
        }
        setParsingPdfName(file.name)
        setIsParsingPdf(true)
        const pdfBase64 = await leerArchivoComoBase64(file)
        const res = await comprasController.parsearPdf({
          filename: file.name,
          pdfBase64,
        })
        if (!res.success || !res.data) {
          toast.error('Error al analizar PDF', res.message || 'No se pudo extraer la información del comprobante.')
          return
        }
        await aplicarDocumentoParseado(res.data, { origen: 'PDF', nombreArchivo: file.name })
      } else {
        const xmlText = await file.text()
        const parsed = parseSunatXmlUbl(xmlText)
        await aplicarDocumentoParseado(parsed, { origen: 'XML', nombreArchivo: file.name })
      }
    } catch (err) {
      toast.error(isPdf ? 'Error al analizar PDF' : 'Error al leer XML', err.message)
    } finally {
      setIsParsingPdf(false)
      setParsingPdfName('')
      e.target.value = ''
    }
  }

  const handleSubmit = async () => {
    if (!proveedorSeleccionado) {
      toast.warning('Proveedor obligatorio', 'Busque y seleccione un proveedor por RUC o Razón Social.')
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
    const sinProducto = items.find((i) => !i.producto_id && !i.crear_nuevo)
    if (sinProducto) {
      toast.warning(
        'Producto sin emparejar',
        `Asigne un producto interno o márquelo como nuevo en "${sinProducto.descripcion_proveedor || sinProducto.nombre}".`
      )
      return
    }
    const nuevoSinNombre = items.find((i) => i.crear_nuevo && !String(i.nombre || '').trim())
    if (nuevoSinNombre) {
      toast.warning('Nombre requerido', 'Ingrese el nombre para cada producto marcado como NUEVO.')
      return
    }
    if (canInsertaPVenta) {
      for (const i of items) {
        const costo = i.es_bonificacion ? 0 : Number(i.precio_unitario || 0)
        const venta = Number(i.precio_venta)
        if (!Number.isFinite(venta) || venta <= 0) {
          toast.warning(
            'P. Venta requerido',
            `El precio de venta de "${i.nombre}" debe ser mayor a 0.00.`
          )
          return
        }
        if (venta < costo) {
          toast.warning(
            'P. Venta menor al costo',
            `En "${i.nombre}", el precio de venta (${venta.toFixed(2)}) no puede ser menor al costo (${costo.toFixed(2)}).`
          )
          return
        }
        if (venta === costo) {
          toast.warning(
            'P. Venta igual al costo',
            `En "${i.nombre}", el precio de venta (${venta.toFixed(2)}) no puede ser igual al costo. Debe existir margen de ganancia.`
          )
          return
        }
      }
    }
    if (Math.abs(ajusteRedondeo) > 0.05) {
      toast.warning('Tolerancia excedida (R88)', 'La diferencia contra el total declarado supera ± S/ 0.05.')
      return
    }
    if (aplicaDetraccion && !codigoDetraccion) {
      toast.warning('Detracción requerida (R70)', 'Seleccione el código de detracción.')
      return
    }

    setIsSubmitting(true)

    let finalProveedorId = proveedorSeleccionado.id
    const esProveedorNuevo =
      Boolean(proveedorSeleccionado.isNuevo) ||
      proveedorSeleccionado.source === 'externo' ||
      String(proveedorSeleccionado.id || '').startsWith('temp_')

    if (esProveedorNuevo) {
      const resProv = await proveedorController.create({
        ruc: proveedorSeleccionado.ruc,
        razon_social: proveedorSeleccionado.razon_social,
        direccion: proveedorSeleccionado.direccion || null,
        ubigeo: proveedorSeleccionado.ubigeo || null,
        es_mercaderia: true,
        activo: true,
      })

      if (!resProv.success || !resProv.data?.id) {
        setIsSubmitting(false)
        toast.error('Error al registrar proveedor', resProv.message || 'No se pudo crear el proveedor.')
        return
      }

      finalProveedorId = resProv.data.id
      const provCreado = { ...resProv.data, isNuevo: false, source: 'local' }
      setProveedores((prev) => [provCreado, ...prev])
      setProveedorSeleccionado(provCreado)
    }

    // Crear productos marcados como NUEVO (desde XML sin emparejar) antes de guardar la compra
    const itemsResueltos = []
    const nuevosProductos = []
    for (const it of items) {
      if (!it.producto_id && it.crear_nuevo) {
        const precioBase = it.es_bonificacion ? 0 : Number(it.precio_unitario || 0)
        const precioVentaFinal = canInsertaPVenta ? Number(it.precio_venta || 0) : 0
        const resProd = await productoController.create({
          nombre: String(it.nombre || it.descripcion_proveedor).trim(),
          palabra_clave: it.codigo_sku_proveedor ? String(it.codigo_sku_proveedor).trim() : undefined,
          tipo_tributo: it.tipo_afectacion_igv_id || '10',
          es_vendible: canInsertaPVenta,
          presentaciones: [
            {
              nombre: 'PRINCIPAL',
              multiplica_por: 1,
              precio_costo: precioBase,
              precio_venta: precioVentaFinal,
              es_base: true,
            },
          ],
        })

        if (!resProd.success || !resProd.data?.id) {
          setIsSubmitting(false)
          toast.error(
            'Error al crear producto',
            resProd.error || `No se pudo crear el producto "${it.nombre}".`
          )
          return
        }

        const prodCreado = resProd.data
        const presBase = prodCreado.presentaciones?.[0] || null
        nuevosProductos.push(prodCreado)
        itemsResueltos.push({
          ...it,
          producto_id: prodCreado.id,
          presentacion_id: presBase?.id || null,
          precio_venta: String(precioVentaFinal),
          crear_nuevo: false,
        })
      } else {
        itemsResueltos.push(it)
      }
    }

    if (nuevosProductos.length > 0) {
      setProductos((prev) => [...nuevosProductos, ...prev])
      setItems(itemsResueltos)
    }

    const payload = {
      id_proveedor: finalProveedorId,
      tipo_comprobante_id: tipoComprobanteId,
      serie: serie.trim().toUpperCase(),
      correlativo: correlativo.trim(),
      id_moneda: idMoneda,
      tipo_cambio: idMoneda === 'PEN' ? 1 : Number(tipoCambio),
      fecha_emision: fechaEmision,
      fecha_vencimiento: fechaVencimiento || fechaEmision,
      monto_flete: Number(montoFlete || 0),
      total_declarado: totalDeclaradoNum !== null && Number.isFinite(totalDeclaradoNum) ? totalDeclaradoNum : undefined,
      aplica_detraccion: aplicaDetraccion,
      codigo_detraccion: aplicaDetraccion ? codigoDetraccion : null,
      monto_detraccion: aplicaDetraccion ? montoDetraccion : 0,
      es_formal: esFormal,
      tipo_origen: tipoOrigen,
      sire_id: sireId,
      archivo_xml: archivoXml,
      archivo_pdf: archivoPdf.trim() || null,
      observacion: observacion.trim() || null,
      items: itemsResueltos.map((it) => ({
        producto_id: it.producto_id,
        presentacion_id: it.presentacion_id || null,
        tipo_afectacion_igv_id: it.tipo_afectacion_igv_id || '10',
        es_bonificacion: Boolean(it.es_bonificacion),
        cantidad: Number(it.cantidad),
        precio_unitario: it.es_bonificacion ? 0 : Number(it.precio_unitario || 0),
        precio_venta: Number(it.precio_venta || 0),
        descripcion_proveedor: it.descripcion_proveedor || null,
        codigo_sku_proveedor: it.codigo_sku_proveedor || null,
      })),
    }

    const res = compraEdit
      ? await comprasController.editar(compraEdit.id, payload)
      : await comprasController.crear(payload)
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        compraEdit ? 'Compra actualizada' : 'Compra registrada (Pendiente)',
        res.data?.alerta_sire ||
        (compraEdit
          ? `Comprobante ${payload.serie}-${payload.correlativo} actualizado.`
          : `Comprobante ${payload.serie}-${payload.correlativo} guardado en estado PENDIENTE. Procéselo para registrar el pago.`)
      )
      onSuccess?.()
      onClose?.()
    } else {
      toast.error('Error al guardar compra', res.message)
    }
  }

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="inline"
      title={compraEdit ? `Editar Compra ${compraEdit.serie}-${compraEdit.correlativo}` : 'Registrar Compra'}
      subtitle={
        sireInicial
          ? `Conversión directa desde SIRE ${sireInicial.periodo} (${sireInicial.serie}-${sireInicial.correlativo})`
          : 'Registro de comprobante en estado PENDIENTE (el pago y recepción se procesan luego)'
      }
      confirmText={compraEdit ? 'Guardar Cambios' : 'Guardar Compra'}
      onConfirm={handleSubmit}
      isProcessing={isSubmitting}
      extraHeader={
        !compraEdit && !archivoXml && !archivoPdf && (
          <label
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-900/30 border border-[#01a59c]/40 text-[#01a59c] text-xs font-bold transition-colors ${
              isParsingPdf ? 'opacity-60 cursor-wait' : 'cursor-pointer hover:bg-teal-100/70'
            }`}
          >
            <DocumentArrowUpIcon className="h-4 w-4" />
            {isParsingPdf ? 'Analizando PDF...' : 'Importar XML / PDF'}
            <input
              type="file"
              accept=".xml,.pdf"
              disabled={isParsingPdf}
              onChange={handleImportArchivo}
              className="hidden"
            />
          </label>
        )
      }
    >
      <div className="space-y-6">
        {(archivoXml || archivoPdf) && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-900/20 border border-[#01a59c]/40 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <CheckBadgeIcon className="h-5 w-5 text-[#01a59c] shrink-0" />
              <div className="min-w-0">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {archivoXml ? 'Compra importada desde XML:' : 'Compra importada desde PDF:'}
                </span>{' '}
                <span className="font-semibold text-[#01a59c] truncate">{archivoXml || archivoPdf}</span>
              </div>
            </div>
            {!compraEdit && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDesvincularArchivo}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 font-bold hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors cursor-pointer"
                >
                  <XMarkIcon className="h-3.5 w-3.5" />
                  Desvincular
                </button>
              </div>
            )}
          </div>
        )}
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
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${esFormal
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
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${!esFormal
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
            <ProveedorSearchInput
              proveedor={proveedorSeleccionado}
              setProveedor={setProveedorSeleccionado}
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

        {/* Sección 2: Buscador Rápido y Detalle de Productos */}
        <div className="space-y-3">
          <div className="relative z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-700 dark:text-slate-200">
                Detalle de Productos
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {items.length} {items.length === 1 ? 'ítem' : 'ítems'}
              </span>
              {items.some((i) => !i.producto_id && !i.crear_nuevo) && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                  {items.filter((i) => !i.producto_id && !i.crear_nuevo).length} sin emparejar
                </span>
              )}
              {items.some((i) => i.crear_nuevo) && (
                <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/40 text-[#01a59c] text-[11px] font-bold">
                  {items.filter((i) => i.crear_nuevo).length} nuevo(s)
                </span>
              )}
            </div>
            <div className="w-full sm:w-96">
              <SearchableSelect
                options={prodPresOptions}
                value={selProdPres}
                onChange={handleSelectProdPres}
                placeholder="+ Buscar y agregar producto o código de barras..."
              />
            </div>
          </div>

          <div className="table-container overflow-x-auto">
            {(() => {
              const showColPrecioVenta = canInsertaPVenta
              return (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="table-thead">
                    <tr>
                      <th className="px-3 py-2.5">Producto</th>
                      <th className="px-3 py-2.5 w-48">Afectación IGV</th>
                      <th className="px-3 py-2.5 text-center w-16">Bonif.</th>
                      <th className="px-3 py-2.5 text-right w-24">Cant.</th>
                      <th className="px-3 py-2.5 text-right w-28">P. Unit. (c/IGV)</th>
                      {showColPrecioVenta && (
                        <th className="px-3 py-2.5 text-right w-28">P. Venta *</th>
                      )}
                      <th className="px-3 py-2.5 text-right w-24">Subtotal</th>
                      <th className="px-3 py-2.5 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={showColPrecioVenta ? 8 : 7} className="px-3 py-8 text-center text-slate-400">
                          Use el buscador superior para agregar productos o importe un XML UBL 2.1.
                        </td>
                      </tr>
                    ) : (
                      items.map((it, idx) => {
                        const lineTotal = it.es_bonificacion
                          ? 0
                          : Number(it.cantidad || 0) * Number(it.precio_unitario || 0)
                        const costoItem = it.es_bonificacion ? 0 : Number(it.precio_unitario || 0)
                        const ventaItem = Number(it.precio_venta)
                        const ventaError =
                          canInsertaPVenta
                            ? it.precio_venta === '' || it.precio_venta === undefined
                              ? 'Requerido'
                              : !Number.isFinite(ventaItem) || ventaItem <= 0
                                ? 'Mayor a 0.00'
                                : ventaItem < costoItem
                                  ? 'Menor al costo'
                                  : ventaItem === costoItem
                                    ? 'Igual al costo'
                                    : ''
                            : ''
                        return (
                          <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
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
                                    <div className="text-[10px] text-slate-500">XML: {it.descripcion_proveedor}</div>
                                  )}
                                </div>
                              ) : it.crear_nuevo ? (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[10px] font-bold leading-none">
                                      NUEVO
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setItems((prev) =>
                                          prev.map((row, i) => (i === idx ? { ...row, crear_nuevo: false } : row))
                                        )
                                      }
                                      className="text-[11px] font-bold text-slate-500 hover:text-[#01a59c] cursor-pointer"
                                    >
                                      Emparejar existente
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    value={it.nombre}
                                    onChange={(e) =>
                                      setItems((prev) =>
                                        prev.map((row, i) => (i === idx ? { ...row, nombre: e.target.value } : row))
                                      )
                                    }
                                    placeholder="Nombre del nuevo producto..."
                                    className={compactInputCls}
                                  />
                                  {!canInsertaPVenta && (
                                    <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                      Pendiente P. Venta en Productos (se creará no vendible)
                                    </div>
                                  )}
                                  {it.codigo_sku_proveedor && (
                                    <div className="text-[10px] text-slate-400">
                                      SKU XML: {it.codigo_sku_proveedor}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="space-y-1.5 p-1.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 truncate">
                                      Sin emparejar: {it.descripcion_proveedor || it.nombre}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const topSug = (it.sugerencias || []).find((s) => s.score >= 55)
                                        if (topSug) {
                                          toast.warning(
                                            'Posible producto duplicado',
                                            `Existe un producto parecido (${topSug.score}%): "${topSug.option.label}". Verifique antes de crear uno nuevo.`
                                          )
                                        }
                                        setItems((prev) =>
                                          prev.map((row, i) =>
                                            i === idx
                                              ? {
                                                ...row,
                                                crear_nuevo: true,
                                                nombre: row.descripcion_proveedor || row.nombre || '',
                                                precio_venta: row.precio_venta ?? '',
                                              }
                                              : row
                                          )
                                        )
                                      }}
                                      className="px-2 py-0.5 rounded-md bg-[#01a59c] hover:bg-[#018e86] text-white text-[10px] font-bold shrink-0 cursor-pointer transition-colors"
                                    >
                                      + Crear nuevo
                                    </button>
                                  </div>
                                  {Array.isArray(it.sugerencias) && it.sugerencias.length > 0 && (
                                    <div className="space-y-1 pt-0.5">
                                      <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                        Sugerencias parecidas (evita duplicados):
                                      </p>
                                      <div className="flex flex-col gap-1">
                                        {it.sugerencias.map((sug, sIdx) => (
                                          <div
                                            key={sug.option.value || sIdx}
                                            className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/90 dark:bg-slate-900/70 border border-amber-200/80 dark:border-amber-800/60"
                                          >
                                            <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                                              <span className="text-[#01a59c] font-bold mr-1">{sug.score}%</span>
                                              {sug.option.label}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const f = sug.option
                                                setItems((prev) =>
                                                  prev.map((row, i) =>
                                                    i === idx
                                                      ? {
                                                        ...row,
                                                        producto_id: f.producto.id,
                                                        presentacion_id: f.presentacion?.id || null,
                                                        nombre: f.producto.nombre,
                                                        presentacion_nombre: f.presentacion?.nombre || '',
                                                        precio_venta: String(Number(f.presentacion?.precio_venta || 0)),
                                                        crear_nuevo: false,
                                                      }
                                                      : row
                                                  )
                                                )
                                              }}
                                              className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shrink-0 cursor-pointer transition-colors"
                                            >
                                              Vincular
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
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
                                              precio_venta: String(Number(f.presentacion?.precio_venta || 0)),
                                              crear_nuevo: false,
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
                                className={`${compactInputCls} text-right`}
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
                                className={`${compactInputCls} text-right disabled:opacity-50`}
                              />
                            </td>
                            {showColPrecioVenta && (
                              <td className="px-3 py-2 text-right">
                                <div>
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={it.precio_venta ?? ''}
                                    onChange={(e) =>
                                      setItems((prev) =>
                                        prev.map((row, i) =>
                                          i === idx ? { ...row, precio_venta: e.target.value } : row
                                        )
                                      )
                                    }
                                    placeholder="0.00"
                                    className={`${compactInputCls} text-right ${ventaError
                                      ? 'border-rose-400 dark:border-rose-500 focus:border-rose-500 text-rose-600 dark:text-rose-400'
                                      : ''
                                      }`}
                                  />
                                  {ventaError && (
                                    <p className="text-[10px] font-semibold text-rose-500 mt-0.5 leading-tight">
                                      {ventaError}
                                    </p>
                                  )}
                                </div>
                              </td>
                            )}
                            <td className="px-3 py-2 text-right font-bold text-slate-900 dark:text-white">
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
              )
            })()}
          </div>
        </div>

        {/* Sección 3: Resumen Fiscal, Detracción SPOT y Condición de Pago */}
        <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
          {/* Detracción + Pago CxP */}
          {/* <div className="space-y-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30">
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
                <span className="text-xs  font-bold text-amber-600">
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

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300">
                Flujo de Procesamiento (R64):
              </p>
              <p>
                Al guardar, la compra se registra en estado <span className="font-bold text-amber-600">PENDIENTE</span> sin procesar pagos ni mover tesorería. Desde el listado podrás <span className="font-bold text-[#01a59c]">Procesar</span> para elegir Contado o Crédito e ingresar opcionalmente a almacén.
              </p>
            </div>
          </div> */}

          {/* Totales y Tolerancia */}
          <div className="space-y-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30 text-xs">
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5 ">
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
          </div>
        </div>
      </div>
    </Modal>

    <Modal
      isOpen={isParsingPdf}
      onClose={() => {}}
      variant="modal"
      size="sm"
      title="Leyendo y extrayendo datos del PDF"
      subtitle={parsingPdfName || 'Procesando comprobante...'}
      showFooter={false}
    >
      <div className="flex items-center gap-3 py-3 text-xs text-slate-600 dark:text-slate-300">
        <ArrowPathIcon className="w-5 h-5 text-[#01a59c] animate-spin shrink-0" />
        <span>
          Analizando el comprobante con IA y preparando cabecera, proveedor e ítems para cargar el formulario...
        </span>
      </div>
    </Modal>
    </>
  )
}
