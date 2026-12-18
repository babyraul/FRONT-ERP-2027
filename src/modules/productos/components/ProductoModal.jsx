import { useState, useEffect, useMemo } from 'react'
import {
  PlusIcon,
  TrashIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  TagIcon,
  CubeIcon,
  DocumentTextIcon,
  ArrowRightIcon,
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  AdjustmentsHorizontalIcon,
  XMarkIcon
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import tablasFijasService from '../../../utils/tablasFijas.js'
import { productoController } from '../controllers/producto.js'
import { toast } from '../../../utils/toast.js'

function parsearListaComas(valor, { quitarEspaciosInternos = false } = {}) {
  if (!valor) return []
  const vistos = new Set()
  const resultado = []
  for (const parte of String(valor).split(',')) {
    const limpio = quitarEspaciosInternos
      ? parte.replace(/\s+/g, '')
      : parte.trim().replace(/\s+/g, ' ')
    if (!limpio) continue
    const clave = limpio.toLowerCase()
    if (vistos.has(clave)) continue
    vistos.add(clave)
    resultado.push(limpio)
  }
  return resultado
}

function sanearListaComas(valor, opts) {
  return parsearListaComas(valor, opts).join(',')
}


export default function ProductoModal({ isOpen, onClose, producto, onSave, variant = 'inline' }) {
  const [loading, setLoading] = useState(false)
  const [touched, setTouched] = useState({}) // Control de campos interactuados
  const [submitted, setSubmitted] = useState(false) // Flag de intento de envío
  const [activeTab, setActiveTab] = useState('producto') // 'producto' | 'presentaciones'
  const [mostrarOpcionesAvanzadas, setMostrarOpcionesAvanzadas] = useState(false) // Dropdown desplegable opcional oculto por defecto

  // Listas maestras para Selects Buscables
  const [unidades, setUnidades] = useState([])
  const [afectaciones, setAfectaciones] = useState([])
  const [categorias, setCategorias] = useState([])
  const [subcategorias, setSubcategorias] = useState([])
  const [tiposExistencia, setTiposExistencia] = useState([])
  const [, setTiposTributos] = useState([])

  // Estado del Formulario Principal
  const [formData, setFormData] = useState({
    nombre: '',
    codigo: '',
    descripcion: '',
    palabra_clave: '',
    codigo_barra: '',
    codigo_sunat: '',
    unidad_medida_id: 'NIU',
    categoria_id: '',
    sub_categoria_id: '',
    tipo_existencia_id: '1',
    tipo_tributo_id: '10',
    stock_minimo: 5,
    es_facturable: true,
    es_vendible: true,
    es_insumo: false,
    es_producido: false,
    es_combo: false,
    activo: true
  })

  // Estructura de Presentaciones (Nombre por defecto 'PRINCIPAL')
  const [presentaciones, setPresentaciones] = useState([
    {
      id: undefined,
      nombre: 'PRINCIPAL',
      cod_barra: '',
      unidad_medida_id: 'NIU',
      multiplica_por: 1,
      precio_costo: 0,
      precio_venta: 0,
      precio_mayor: 0,
      cantidad_minima_mayor: 0,
      precio_especial: 0,
      cantidad_minima_especial: 0,
      precio_otros: 0,
      activo: true
    }
  ])

  useEffect(() => {
    setActiveTab('producto')
    setTouched({})
    setSubmitted(false)
    setMostrarOpcionesAvanzadas(false)

    if (producto) {
      setFormData({
        nombre: producto.nombre || '',
        codigo: producto.codigo || '',
        descripcion: producto.descripcion || '',
        palabra_clave: producto.palabra_clave || '',
        codigo_barra: producto.codigo_barra || '',
        codigo_sunat: producto.codigo_sunat || '',
        unidad_medida_id: producto.unidad_medida_id || 'NIU',
        categoria_id: producto.categoria_id || '',
        sub_categoria_id: producto.sub_categoria_id || '',
        tipo_existencia_id: producto.tipo_existencia_id || '1',
        tipo_tributo_id: producto.tipo_tributo_id || '10',
        stock_minimo: Number(producto.stock_minimo || 0),
        es_facturable: producto.es_facturable ?? true,
        es_vendible: producto.es_vendible ?? true,
        es_insumo: producto.es_insumo ?? false,
        es_producido: producto.es_producido ?? false,
        es_combo: producto.es_combo ?? false,
        activo: producto.activo ?? true
      })

      if (Array.isArray(producto.presentaciones) && producto.presentaciones.length > 0) {
        const ordenadas = [...producto.presentaciones].sort((a, b) => {
          const multA = Number(a.multiplica_por || 1)
          const multB = Number(b.multiplica_por || 1)
          if (multA !== multB) return multA - multB
          const esPrincA = String(a.nombre || '').trim().toUpperCase() === 'PRINCIPAL' ? 0 : 1
          const esPrincB = String(b.nombre || '').trim().toUpperCase() === 'PRINCIPAL' ? 0 : 1
          return esPrincA - esPrincB
        })
        setPresentaciones(ordenadas.map((p, idx) => ({
          ...p,
          nombre: p.nombre || (idx === 0 ? 'PRINCIPAL' : `PRESENTACIÓN ${idx + 1}`),
          unidad_medida_id: p.unidad_medida_id || producto.unidad_medida_id || 'NIU',
          precio_costo: Number(p.precio_costo || 0),
          precio_venta: Number(p.precio_venta || 0),
          precio_mayor: Number(p.precio_mayor || 0),
          cantidad_minima_mayor: Number(p.cantidad_minima_mayor || 0),
          precio_especial: Number(p.precio_especial || 0),
          cantidad_minima_especial: Number(p.cantidad_minima_especial || 0),
          precio_otros: Number(p.precio_otros || 0),
          multiplica_por: Number(p.multiplica_por || 1)
        })))
      } else {
        setPresentaciones([
          {
            nombre: 'PRINCIPAL',
            cod_barra: producto.codigo_barra || '',
            unidad_medida_id: producto.unidad_medida_id || 'NIU',
            multiplica_por: 1,
            precio_costo: Number(producto.precio_costo || 0),
            precio_venta: Number(producto.precio_venta || 0),
            precio_mayor: Number(producto.precio_mayor || 0),
            cantidad_minima_mayor: Number(producto.cantidad_minima_mayor || 0),
            precio_especial: Number(producto.precio_especial || 0),
            cantidad_minima_especial: Number(producto.cantidad_minima_especial || 0),
            precio_otros: 0,
            activo: true
          }
        ])
      }
    } else {
      setFormData({
        nombre: '',
        codigo: '',
        descripcion: '',
        palabra_clave: '',
        codigo_barra: '',
        codigo_sunat: '',
        unidad_medida_id: 'NIU',
        categoria_id: '',
        sub_categoria_id: '',
        tipo_existencia_id: '1',
        tipo_tributo_id: '10',
        stock_minimo: 5,
        es_facturable: true,
        es_vendible: true,
        es_insumo: false,
        es_producido: false,
        es_combo: false,
        activo: true
      })
      setPresentaciones([
        {
          nombre: 'PRINCIPAL',
          cod_barra: '',
          unidad_medida_id: 'NIU',
          multiplica_por: 1,
          precio_costo: 0,
          precio_venta: 0,
          precio_mayor: 0,
          precio_especial: 0,
          precio_otros: 0,
          activo: true
        }
      ])
    }
  }, [producto, isOpen])

  // Carga de catálogos maestros
  useEffect(() => {
    const fetchCatalogos = async () => {
      const [
        resUnidades,
        resAfect,
        resCat,
        resSubcat,
        resExist,
        resTrib
      ] = await Promise.all([
        tablasFijasService.getTiposUnidadesMedida(),
        tablasFijasService.getTiposAfectacionIgv(),
        tablasFijasService.getCategorias(),
        tablasFijasService.getSubcategorias(),
        tablasFijasService.getTiposExistencia(),
        tablasFijasService.getTiposTributos()
      ])

      if (resUnidades.success) setUnidades(resUnidades.data)
      if (resAfect.success) setAfectaciones(resAfect.data)
      if (resCat.success) setCategorias(resCat.data)
      if (resSubcat.success) setSubcategorias(resSubcat.data)
      if (resExist.success) setTiposExistencia(resExist.data)
      if (resTrib.success) setTiposTributos(resTrib.data)
    }

    if (isOpen) {
      fetchCatalogos()
    }
  }, [isOpen])

  // Opciones formateadas para los SearchableSelect
  const opcionesUnidades = useMemo(() => {
    return unidades.map(u => ({
      value: u.codigo || u.id,
      label: `${u.descripcion}`,
      sublabel: u.codigo
    }))
  }, [unidades])

  const opcionesCategorias = useMemo(() => {
    return categorias.map(c => ({
      value: c.id,
      label: c.nombre
    }))
  }, [categorias])

  const opcionesSubcategorias = useMemo(() => {
    return subcategorias
      .filter(sc => !formData.categoria_id || !sc.idcategoria || sc.idcategoria === formData.categoria_id)
      .map(sc => ({
        value: sc.id,
        label: sc.Nombre || sc.nombre
      }))
  }, [subcategorias, formData.categoria_id])

  const opcionesExistencias = useMemo(() => {
    return tiposExistencia.map(te => ({
      value: te.id,
      label: te.descripcion,
      sublabel: te.codigo
    }))
  }, [tiposExistencia])

  const opcionesAfectaciones = useMemo(() => {
    return afectaciones.map(a => ({
      value: String(a.codigo),
      label: `${a.codigo} - ${a.descripcion}`,
      sublabel: String(a.codigo)
    }))
  }, [afectaciones])

  // Validaciones en tiempo real
  const errors = useMemo(() => {
    const errs = {
      nombre: '',
      unidad_medida_id: '',
      tipo_existencia_id: '',
      tipo_tributo_id: '',
      presentaciones: []
    }

    // 1. Nombre comercial
    if (!formData.nombre.trim()) {
      errs.nombre = 'El nombre comercial es obligatorio.'
    } else if (formData.nombre.trim().length < 3) {
      errs.nombre = 'El nombre debe tener al menos 3 caracteres.'
    }

    // 2. Unidad base
    if (!formData.unidad_medida_id) {
      errs.unidad_medida_id = 'Selecciona una unidad de medida base.'
    }

    // 3. Presentaciones
    presentaciones.forEach((p, idx) => {
      const pErr = {
        nombre: '',
        unidad: '',
        precio_costo: '',
        precio_venta: '',
        precio_mayor: '',
        cantidad_minima_mayor: '',
        precio_especial: '',
        cantidad_minima_especial: '',
        precio_otros: '',
        relacion_precios: ''
      }

      if (!p.nombre || !p.nombre.trim()) {
        pErr.nombre = 'El nombre de la presentación es requerido.'
      }

      const unidadPres = idx === 0 ? (p.unidad_medida_id || formData.unidad_medida_id) : p.unidad_medida_id
      if (!unidadPres || !String(unidadPres).trim()) {
        pErr.unidad = 'Selecciona una unidad de medida.'
      }

      const costo = Number(p.precio_costo || 0)
      const venta = Number(p.precio_venta || 0)
      const mayor = Number(p.precio_mayor || 0)
      const especial = Number(p.precio_especial || 0)
      const otros = Number(p.precio_otros || 0)
      const minMayor = Number(p.cantidad_minima_mayor || 0)
      const minEspecial = Number(p.cantidad_minima_especial || 0)

      if (costo < 0) {
        pErr.precio_costo = 'El costo no puede ser negativo.'
      }

      if (venta <= 0) {
        pErr.precio_venta = 'El precio de venta debe ser mayor a 0.00.'
      } else if (venta < costo) {
        pErr.relacion_precios = `El precio de venta (S/. ${venta.toFixed(2)}) es menor al costo (S/. ${costo.toFixed(2)}). Margen negativo.`
        pErr.precio_venta = 'No puede ser menor al costo.'
      } else if (venta === costo) {
        pErr.relacion_precios = `El precio de venta (S/. ${venta.toFixed(2)}) no puede ser igual al costo. Debe existir un margen de ganancia.`
        pErr.precio_venta = 'Debe ser mayor al costo.'
      }

      if (mayor < 0) pErr.precio_mayor = 'No puede ser negativo.'
      else if (mayor > 0 && mayor <= costo) pErr.precio_mayor = 'No puede ser menor al costo.'
      if (mayor > 0 && minMayor < 1) pErr.cantidad_minima_mayor = 'Requerido (>= 1)'
      if (especial < 0) pErr.precio_especial = 'No puede ser negativo.'
      else if (especial > 0 && especial <= costo) pErr.precio_especial = 'No puede ser menor al costo.'
      if (especial > 0 && minEspecial < 1) pErr.cantidad_minima_especial = 'Requerido (>= 1)'
      if (otros < 0) pErr.precio_otros = 'No puede ser negativo.'
      else if (otros > 0 && otros <= costo) pErr.precio_otros = 'No puede ser menor al costo.'

      errs.presentaciones[idx] = pErr
    })

    return errs
  }, [formData, presentaciones])

  // Identificar errores por sección/pestaña
  const hasProductoErrors = useMemo(() => {
    return Boolean(errors.nombre || errors.unidad_medida_id)
  }, [errors])

  const hasPresentacionErrors = useMemo(() => {
    return errors.presentaciones.some(p =>
      p.nombre || p.unidad || p.precio_costo || p.precio_venta || p.relacion_precios || p.precio_mayor || p.cantidad_minima_mayor || p.precio_especial || p.cantidad_minima_especial || p.precio_otros
    )
  }, [errors])

  // Determinar si hay errores globales
  const hasErrors = useMemo(() => {
    return hasProductoErrors || hasPresentacionErrors
  }, [hasProductoErrors, hasPresentacionErrors])

  // Contar cantidad de problemas
  const totalErroresCount = useMemo(() => {
    let count = 0
    if (errors.nombre) count++
    if (errors.unidad_medida_id) count++
    errors.presentaciones.forEach(p => {
      if (p.nombre) count++
      if (p.unidad) count++
      if (p.precio_venta) count++
      if (p.precio_costo) count++
      if (p.precio_mayor) count++
      if (p.cantidad_minima_mayor) count++
      if (p.precio_especial) count++
      if (p.cantidad_minima_especial) count++
      if (p.precio_otros) count++
      if (p.relacion_precios) count++
    })
    return count
  }, [errors])

  const handleBlurField = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }))
  }

  const handleBlurPresentacion = (idx, field) => {
    setTouched(prev => ({ ...prev, [`pres_${idx}_${field}`]: true }))
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))

    // Si cambia el código de barras principal, sincronizar la presentación principal si coincide o está vacía
    if (name === 'codigo_barra') {
      setPresentaciones(prev => {
        if (!prev || prev.length === 0) return prev
        const updated = [...prev]
        if (!updated[0].cod_barra || updated[0].cod_barra === formData.codigo_barra) {
          updated[0] = { ...updated[0], cod_barra: value }
        }
        return updated
      })
    }
  }

  const handleSanitizeCommaField = (field, quitarEspaciosInternos) => {
    const rawVal = formData[field]
    const saneado = sanearListaComas(rawVal, { quitarEspaciosInternos })
    if (saneado === (rawVal || '')) return
    setFormData(prev => ({ ...prev, [field]: saneado }))
    if (field === 'codigo_barra') {
      const prevSaneado = sanearListaComas(rawVal, { quitarEspaciosInternos: true })
      setPresentaciones(prev => {
        if (!prev || prev.length === 0) return prev
        const updated = [...prev]
        const presCod = sanearListaComas(updated[0].cod_barra, { quitarEspaciosInternos: true })
        if (!presCod || presCod === prevSaneado || updated[0].cod_barra === rawVal) {
          updated[0] = { ...updated[0], cod_barra: saneado }
        }
        return updated
      })
    }
  }

  const handleSanitizePresentacionCodBarra = (index) => {
    setPresentaciones(prev => {
      const updated = [...prev]
      const rawVal = updated[index]?.cod_barra
      const saneado = sanearListaComas(rawVal, { quitarEspaciosInternos: true })
      if (saneado === (rawVal || '')) return prev
      updated[index] = { ...updated[index], cod_barra: saneado }
      return updated
    })
  }

  const handleSelectField = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
    setTouched(prev => ({ ...prev, [field]: true }))

    // Sincronización hereditaria automática: La presentación PRINCIPAL siempre hereda la unidad de medida base
    if (field === 'unidad_medida_id') {
      setPresentaciones(prev => {
        if (!prev || prev.length === 0) return prev
        const updated = [...prev]
        updated[0] = {
          ...updated[0],
          unidad_medida_id: value
        }
        return updated
      })
    }
  }

  const handlePresentacionChange = (index, field, value) => {
    setPresentaciones(prev => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  const handleAddPresentacion = () => {
    setPresentaciones(prev => [
      ...prev,
      {
        nombre: `PRESENTACIÓN ${prev.length + 1}`,
        cod_barra: '',
        unidad_medida_id: formData.unidad_medida_id || 'NIU',
        multiplica_por: 1,
        precio_costo: 0,
        precio_venta: 0,
        precio_mayor: 0,
        precio_especial: 0,
        precio_otros: 0,
        activo: true
      }
    ])
    // Asegurar que estamos en la pestaña de presentaciones al agregar
    setActiveTab('presentaciones')
  }

  const handleRemovePresentacion = (index) => {
    if (presentaciones.length <= 1) {
      return toast.warning('Atención', 'El producto debe tener al menos una presentación (PRINCIPAL).')
    }
    setPresentaciones(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e) => {
    if (e) e.preventDefault()
    setSubmitted(true)

    if (hasErrors) {
      // Redirigir a la pestaña que contenga el error
      if (hasProductoErrors && activeTab !== 'producto') {
        setActiveTab('producto')
      } else if (hasPresentacionErrors && activeTab !== 'presentaciones') {
        setActiveTab('presentaciones')
      }
      return toast.error(
        'Formulario incompleto o con errores',
        `Por favor revisa los ${totalErroresCount} campos resaltados en rojo antes de continuar.`
      )
    }

    // Validar y asegurar unidad_medida_id y códigos saneados en cada presentación
    const presentacionesConUnidad = presentaciones.map((p, idx) => {
      const unidad = (p.unidad_medida_id || (idx === 0 ? formData.unidad_medida_id : '') || formData.unidad_medida_id || '').trim()
      const codBarraSaneado = sanearListaComas(p.cod_barra, { quitarEspaciosInternos: true })
      return {
        ...p,
        cod_barra: codBarraSaneado || null,
        unidad_medida_id: unidad
      }
    })

    const presSinUnidad = presentacionesConUnidad.find(p => !p.unidad_medida_id)
    if (presSinUnidad) {
      if (activeTab !== 'presentaciones') setActiveTab('presentaciones')
      return toast.error(
        'Unidad de medida requerida',
        `La presentación "${presSinUnidad.nombre || 'Sin nombre'}" debe tener asignada una unidad de medida.`
      )
    }

    setLoading(true)

    const codigoBarraSaneado = sanearListaComas(formData.codigo_barra, { quitarEspaciosInternos: true })
    const palabraClaveSaneada = sanearListaComas(formData.palabra_clave, { quitarEspaciosInternos: false })

    const payload = {
      ...formData,
      codigo_barra: codigoBarraSaneado || null,
      palabra_clave: palabraClaveSaneada || null,
      categoria_id: formData.categoria_id ? String(formData.categoria_id).trim() : null,
      sub_categoria_id: formData.sub_categoria_id ? String(formData.sub_categoria_id).trim() : null,
      presentaciones: presentacionesConUnidad
    }

    try {
      if (producto?.id) {
        const res = await productoController.update(producto.id, payload)
        if (!res.success) throw new Error(res.error)
        toast.success('Producto actualizado', `"${formData.nombre}" ha sido actualizado con éxito.`)
      } else {
        const res = await productoController.create(payload)
        if (!res.success) throw new Error(res.error)
        toast.success('Producto registrado', `"${formData.nombre}" ha sido creado con éxito.`)
      }
      onSave()
      onClose()
    } catch (err) {
      toast.error('Error al guardar', err.message || 'No se pudo guardar el producto.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      title={producto?.id ? 'Editar Producto y Precios' : 'Nuevo Producto y Precios'}
      subtitle={
        producto?.codigo ? (
          <span className="flex items-center gap-2">
            <span className="text-xs text-slate-700 dark:text-slate-300 font-bold">
              {producto.codigo} - {producto.nombre}
            </span>
          </span>
        ) : (
          'Define el catálogo del producto, facturación y presentaciones comerciales.'
        )
      }
      maxWidth="max-w-5xl w-full"
      size="4xl"
      confirmButtonId="productoForm"
      isProcessing={loading}
      confirmText={producto?.id ? 'Actualizar Producto' : 'Guardar Producto'}
    >
      <form id="productoForm" onSubmit={handleSubmit} className="space-y-4">

        {/* ── NAVEGACIÓN TIPO FIXED SUB-HEADER ── */}
        <div className="sticky -top-6 -mx-6 px-6 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md z-20 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('producto')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'producto'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <TagIcon className="h-4 w-4" />
              <span>1. Datos del Producto y Facturación</span>
              {(submitted || Object.keys(touched).length > 0) && hasProductoErrors && (
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" title="Hay campos con error en esta sección" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('presentaciones')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'presentaciones'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <CubeIcon className="h-4 w-4" />
              <span>2. Presentaciones y Precios</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px]  font-black ${activeTab === 'presentaciones'
                ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                : 'bg-slate-300/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}>
                {presentaciones.length}
              </span>
              {(submitted || Object.keys(touched).length > 0) && hasPresentacionErrors && (
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" title="Hay errores en las presentaciones" />
              )}
            </button>
          </div>

          {/* Botón rápido para agregar presentación visible en la navegación */}
          {activeTab === 'presentaciones' && (
            <button
              type="button"
              onClick={handleAddPresentacion}
              className="px-3 py-1.5 text-xs font-bold text-white bg-[#01a59c] hover:bg-[#018e86] rounded-xl flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <PlusIcon className="h-4 w-4" />
              <span>Agregar Presentación</span>
            </button>
          )}
        </div>

        {/* ── BANNER DE ALERTA DINÁMICO EN CASO DE ERRORES ── */}
        {(submitted || Object.keys(touched).length > 0) && hasErrors && (
          <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 rounded-xl flex items-start gap-2.5 animate-in fade-in duration-200">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-bold text-red-800 dark:text-red-300">
                Se detectaron {totalErroresCount} observaciones en el formulario:
              </span>
              <p className="text-red-600 dark:text-red-400 mt-0.5">
                {hasProductoErrors && 'Revisa los campos de identificación o unidad en la pestaña "Datos del Producto". '}
                {hasPresentacionErrors && 'Revisa los precios o nombres en la pestaña "Presentaciones y Precios".'}
              </p>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SECCIÓN 1: DATOS DEL PRODUCTO Y FACTURACIÓN
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'producto' && (
          <div className="space-y-4 animate-in fade-in duration-150 mx-auto">
            {/* 1.1 Identificación del Producto (Cada campo en una fila / columna completa) */}
            <div className="">
              {/* Campos en Una Sola Columna */}
              <div className="space-y-3.5">
                {/* 1. Nombre Comercial */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                    <span>Nombre Comercial *</span>
                    {(submitted || touched.nombre) && errors.nombre && (
                      <span className="text-[11px] text-rose-500 font-semibold flex items-center gap-1 animate-pulse">
                        <ExclamationCircleIcon className="h-3.5 w-3.5" />
                        {errors.nombre}
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      name="nombre"
                      required
                      value={formData.nombre}
                      onChange={handleChange}
                      onBlur={() => handleBlurField('nombre')}
                      placeholder="Ej. Arroz Extra Costeño 1kg"
                      className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all ${(submitted || touched.nombre) && errors.nombre ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20'}`}
                    />
                    {(submitted || touched.nombre) && errors.nombre && (
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-rose-500 group">
                        <ExclamationCircleIcon className="h-4 w-4" />
                        <span className="absolute bottom-full right-0 mb-1 hidden group-hover:block bg-slate-900 text-white text-[11px] px-2.5 py-1 rounded-lg shadow-xl whitespace-nowrap z-30">
                          {errors.nombre}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Códigos de Barras / SKU Principal (uno o varios separados por coma) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Códigos de Barras / SKU Principal
                  </label>
                  <input
                    type="text"
                    name="codigo_barra"
                    value={formData.codigo_barra}
                    onChange={handleChange}
                    onBlur={() => handleSanitizeCommaField('codigo_barra', true)}
                    placeholder="Ej. 775123456789, 775987654321 (separados por comas)"
                    className="w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 "
                  />
                </div>
                {/* 11. Código SUNAT */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Código de Producto SUNAT / UNSPSC <span className="text-[11px] text-slate-400 font-normal">(8 dígitos)</span>
                  </label>
                  <input
                    type="text"
                    name="codigo_sunat"
                    value={formData.codigo_sunat}
                    onChange={handleChange}
                    placeholder="Ej. 50192701 (Opcional según normativa)"
                    className="w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 "
                  />
                </div>
                {/* 4. Palabras Clave (una o varias separadas por coma) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Palabras Clave
                  </label>
                  <input
                    type="text"
                    name="palabra_clave"
                    value={formData.palabra_clave}
                    onChange={handleChange}
                    onBlur={() => handleSanitizeCommaField('palabra_clave', false)}
                    placeholder="Ej. arroz, grano largo, costeño, abarrotes"
                    className="w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20"
                  />
                </div>
                {/* 7. Unidad de Medida Base */}
                <div>
                  <SearchableSelect
                    label="Unidad de Medida Base *"
                    options={opcionesUnidades}
                    value={formData.unidad_medida_id}
                    onChange={(val) => handleSelectField('unidad_medida_id', val)}
                    placeholder="Buscar unidad..."
                    allowEmpty={false}
                    error={(submitted || touched.unidad_medida_id) ? errors.unidad_medida_id : ''}
                  />
                  <div className="mt-1 px-3 py-1.5 rounded-lg bg-teal-50/50 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/40 flex items-center justify-between">
                    <span className="text-[11px] text-teal-800 dark:text-teal-300">
                      La presentación <strong className="font-bold">PRINCIPAL</strong> heredará esta unidad base.
                    </span>
                    <span className="text-[10px]  font-bold text-[#01a59c] dark:text-teal-400 uppercase">
                      {formData.unidad_medida_id || 'NIU'}
                    </span>
                  </div>
                </div>
                {/* 8. Stock Mínimo */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                    <span>Stock Mínimo para Alerta</span>
                    <span className="text-[10px]  font-bold text-[#01a59c] dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded">
                      En unidades base: {formData.unidad_medida_id || 'NIU'}
                    </span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    name="stock_minimo"
                    value={formData.stock_minimo}
                    onChange={handleChange}
                    placeholder="Ej. 5"
                    className="w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 "
                  />
                </div>
              </div>
            </div>

            {/* 1.2 Sección Unificada de Configuración Avanzada y Opcional (Dropdown / Acordeón) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden transition-all">
              {/* Cabecera / Disparador del Dropdown */}
              <button
                type="button"
                onClick={() => setMostrarOpcionesAvanzadas(prev => !prev)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors cursor-pointer select-none"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                    <AdjustmentsHorizontalIcon className="h-4 w-4 text-[#01a59c]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                        Configuración Opcional y Avanzada del Producto
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        Opcional
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Categorías, descripción detallada, parámetros fiscales SUNAT y opciones operativas de venta.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span className="hidden sm:inline">
                    {mostrarOpcionesAvanzadas ? 'Ocultar' : 'Configurar'}
                  </span>
                  {mostrarOpcionesAvanzadas ? (
                    <ChevronUpIcon className="h-4 w-4 text-[#01a59c]" />
                  ) : (
                    <ChevronDownIcon className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </button>

              {/* Contenido Desplegable (Dropdown) */}
              {mostrarOpcionesAvanzadas && (
                <div className="p-5 border-t border-slate-100 dark:border-slate-800/80 space-y-5 animate-in fade-in duration-200 bg-slate-50/30 dark:bg-slate-900/40">
                  {/* Subsección A: Clasificación y Categorización */}
                  <div className="space-y-3.5">
                    {/* Descripción Detallada */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Descripción Detallada
                      </label>
                      <textarea
                        rows={2}
                        name="descripcion"
                        value={formData.descripcion}
                        onChange={handleChange}
                        placeholder="Detalle o notas del producto para cotizaciones, presupuestos o reportes..."
                        className="w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 resize-none"
                      />
                    </div>

                    {/* Categoría */}
                    <div>
                      <SearchableSelect
                        label="Categoría del Producto"
                        options={opcionesCategorias}
                        value={formData.categoria_id}
                        onChange={(val) => handleSelectField('categoria_id', val)}
                        placeholder="Buscar categoría..."
                        emptyOptionLabel="-- Sin Categoría --"
                      />
                    </div>

                    {/* Subcategoría */}
                    <div>
                      <SearchableSelect
                        label="Subcategoría"
                        options={opcionesSubcategorias}
                        value={formData.sub_categoria_id}
                        onChange={(val) => handleSelectField('sub_categoria_id', val)}
                        placeholder="Buscar subcategoría..."
                        emptyOptionLabel="-- Sin Subcategoría --"
                      />
                    </div>
                  </div>

                  {/* Subsección B: Parámetros Fiscales y Facturación Electrónica (SUNAT) */}
                  <div className="space-y-3.5">

                    {/* Tipo de Existencia */}
                    <div>
                      <SearchableSelect
                        label="Tipo de Existencia"
                        options={opcionesExistencias}
                        value={formData.tipo_existencia_id}
                        onChange={(val) => handleSelectField('tipo_existencia_id', val)}
                        placeholder="Buscar tipo existencia..."
                        allowEmpty={false}
                      />
                    </div>

                    {/* Afectación al IGV */}
                    <div>
                      <SearchableSelect
                        label="Tipo de Afectación al IGV"
                        options={opcionesAfectaciones}
                        value={formData.tipo_tributo_id}
                        onChange={(val) => handleSelectField('tipo_tributo_id', val)}
                        placeholder="Buscar afectación..."
                        allowEmpty={false}
                      />
                    </div>
                  </div>

                  {/* Subsección C: Comportamiento Operativo y Opciones de Venta */}
                  <div className="space-y-3">
                    <div className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                      {/* Switch 1: Facturable (FE) */}
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                            Facturación Electrónica (FE)
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Permite emitir facturas, boletas y notas electrónicas con este ítem.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={formData.es_facturable}
                          onClick={() => setFormData(prev => ({ ...prev, es_facturable: !prev.es_facturable }))}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#01a59c] focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${formData.es_facturable ? 'bg-[#01a59c]' : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${formData.es_facturable ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </button>
                      </div>

                      {/* Switch 2: Vendible en POS */}
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                            Vendible en Punto de Venta (POS)
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Aparece visible en el buscador y catálogo rápido del módulo de ventas.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={formData.es_vendible}
                          onClick={() => setFormData(prev => ({ ...prev, es_vendible: !prev.es_vendible }))}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#01a59c] focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${formData.es_vendible ? 'bg-[#01a59c]' : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${formData.es_vendible ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </button>
                      </div>

                      {/* Switch 3: Es Producido */}
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                            Producto Elaborado / Producido
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Su stock ingresa formalmente vía Orden de Producción (no descuenta receta al vender en POS).
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          disabled={Boolean(formData.es_combo)}
                          aria-checked={formData.es_producido}
                          onClick={() => setFormData(prev => ({ ...prev, es_producido: !prev.es_producido }))}
                          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#01a59c] focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${formData.es_combo ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'} ${formData.es_producido ? 'bg-[#01a59c]' : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${formData.es_producido ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </button>
                      </div>


                      {/* Switch 5: Es Insumo */}
                      <div className="py-2.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                            Es Insumo o Materia Prima
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Utilizado en compras y recetas. Al activarlo sugiere ocultar del POS (puedes reactivar Vendible si es dual).
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          disabled={Boolean(formData.es_combo)}
                          aria-checked={formData.es_insumo}
                          onClick={() => setFormData(prev => {
                            const nextInsumo = !prev.es_insumo
                            return {
                              ...prev,
                              es_insumo: nextInsumo,
                              es_vendible: nextInsumo ? false : prev.es_vendible
                            }
                          })}
                          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#01a59c] focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${formData.es_combo ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'} ${formData.es_insumo ? 'bg-[#01a59c]' : 'bg-slate-200 dark:bg-slate-700'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${formData.es_insumo ? 'translate-x-5' : 'translate-x-0'
                              }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SECCIÓN 2: PRESENTACIONES Y Precios
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'presentaciones' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Cabecera y botón de agregar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-teal-50/50 dark:bg-teal-950/20 rounded-2xl border border-teal-100 dark:border-teal-900/40">
              <div>
                <h3 className="text-xs font-bold text-[#01a59c] dark:text-teal-400 uppercase tracking-wider flex items-center gap-2">
                  <CubeIcon className="h-4 w-4" />
                  <span>Presentaciones Comerciales y Estructura de Precios (S/.)</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  La presentación inicial es <strong>PRINCIPAL</strong>. Configura las unidades de venta (ej: Sixpack, Caja, Blister) con su respectivo factor de conversión.
                </p>
              </div>
            </div>

            {/* Listado de tarjetas de presentaciones */}
            <div className="space-y-3">
              {presentaciones.map((pres, idx) => {
                const pErr = errors.presentaciones[idx] || {}
                const margenSoles = Number(pres.precio_venta || 0) - Number(pres.precio_costo || 0)
                const margenPorcentaje = Number(pres.precio_costo || 0) > 0
                  ? ((margenSoles / Number(pres.precio_costo)) * 100).toFixed(1)
                  : '100.0'

                const hasPresError = Boolean(
                  pErr.nombre || pErr.precio_venta || pErr.precio_costo || pErr.relacion_precios
                )

                return (
                  <div
                    key={pres.id || `${pres.nombre || 'pres'}-${pres.multiplica_por || 1}-${idx}`}
                    className={`p-4 bg-white dark:bg-slate-900 rounded-xl border shadow-sm space-y-3 transition-colors ${hasPresError
                      ? 'border-red-300 dark:border-red-800/80 bg-red-50/10'
                      : 'border-slate-200 dark:border-slate-800'
                      }`}
                  >
                    {/* Header de la tarjeta de presentación */}
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`h-6 w-6 rounded-full flex items-center justify-center font-bold text-xs  ${hasPresError
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                          : 'bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300'
                          }`}>
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                          {pres.nombre || `PRESENTACIÓN ${idx + 1}`}
                        </span>
                        {idx === 0 && (
                          <span className="text-[10px] bg-teal-100 dark:bg-teal-900/30 text-[#01a59c] dark:text-teal-400 font-semibold px-2 py-0.5 rounded-full">
                            Predeterminada
                          </span>
                        )}

                        {/* Margen dinámico calculado */}
                        {Number(pres.precio_venta) > 0 && Number(pres.precio_costo) >= 0 && (
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ml-1 ${margenSoles <= 0
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            }`}>
                            Margen: S/. {margenSoles.toFixed(2)} ({margenPorcentaje}%)
                          </span>
                        )}
                      </div>

                      {idx > 0 && presentaciones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePresentacion(idx)}
                          className="p-1 text-slate-400 hover:text-red-600 transition-colors rounded-md cursor-pointer"
                          title="Eliminar presentación"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* ALERTA DE MARGEN NEGATIVO EN TIEMPO REAL */}
                    {pErr.relacion_precios && (
                      <div className="px-3 py-1.5 bg-red-100/70 dark:bg-red-900/40 border border-red-300 dark:border-red-800 rounded-lg flex items-center gap-2 text-xs text-red-700 dark:text-red-300 animate-in fade-in">
                        <ExclamationCircleIcon className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                        <span>{pErr.relacion_precios}</span>
                      </div>
                    )}

                    {/* Fila 1: Nombre, Unidad, Código de Barras y Factor Multiplicador */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-start">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                          <span>Nombre Presentación *</span>
                          {pErr.nombre && (
                            <span className="text-[11px] text-rose-500 font-semibold">{pErr.nombre}</span>
                          )}
                        </label>
                        <input
                          type="text"
                          required
                          value={pres.nombre}
                          onChange={(e) => handlePresentacionChange(idx, 'nombre', e.target.value.toUpperCase())}
                          onBlur={() => handleBlurPresentacion(idx, 'nombre')}
                          placeholder="Ej. PRINCIPAL, CAJA X 12, BLISTER"
                          className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all uppercase ${pErr.nombre ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20'}`}
                        />
                      </div>

                      {/* Unidad de Medida: Heredada en la presentación PRINCIPAL */}
                      {idx === 0 ? (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                            <span>Unidad de Medida</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900/50 text-[#01a59c] dark:text-teal-300 font-bold uppercase">
                              Heredada
                            </span>
                          </label>
                          <div
                            className="w-full px-3.5 py-2.5 border-2 border-slate-200 dark:border-slate-700 rounded-xl bg-slate-100/90 dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between"
                            title="La presentación principal hereda y sincroniza automáticamente la Unidad Base del producto"
                          >
                            <span className="truncate">
                              {opcionesUnidades.find(u => u.value === (formData.unidad_medida_id || pres.unidad_medida_id))?.label || formData.unidad_medida_id || 'NIU'}
                            </span>
                            <span className="text-[10px]  text-slate-400 font-semibold shrink-0 ml-1">
                              ({formData.unidad_medida_id || 'NIU'})
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <SearchableSelect
                            label="Unidad de Medida *"
                            options={opcionesUnidades}
                            value={pres.unidad_medida_id || ''}
                            onChange={(val) => handlePresentacionChange(idx, 'unidad_medida_id', val)}
                            placeholder="Buscar unidad..."
                            allowEmpty={false}
                            error={submitted && !pres.unidad_medida_id ? 'Requerido' : ''}
                          />
                        </div>
                      )}

                      {/* Código de Barras / SKU (acepta varios separados por comas) */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Códigos de Barras / SKU
                        </label>
                        <input
                          type="text"
                          value={pres.cod_barra || ''}
                          onChange={(e) => handlePresentacionChange(idx, 'cod_barra', e.target.value)}
                          onBlur={() => handleSanitizePresentacionCodBarra(idx)}
                          placeholder={idx === 0 && formData.codigo_barra ? formData.codigo_barra : "Ej. 775001, 775002"}
                          className="w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 "
                        />
                        {idx === 0 && formData.codigo_barra && !pres.cod_barra && (
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            Usa: {formData.codigo_barra}
                          </span>
                        )}
                        {parsearListaComas(pres.cod_barra, { quitarEspaciosInternos: true }).length > 1 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {parsearListaComas(pres.cod_barra, { quitarEspaciosInternos: true }).map((cb) => (
                              <span
                                key={cb}
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10px] "
                              >
                                {cb}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Multiplica por: Bloqueado a 1 en la PRINCIPAL, editable en secundarias */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                          <span>Multiplica por</span>
                          {idx === 0 && (
                            <span className="text-[9px] text-slate-400 font-normal">Base x1</span>
                          )}
                        </label>
                        {idx === 0 ? (
                          <div>
                            <div
                              className="w-full px-3.5 py-2.5 border-2 border-slate-200 dark:border-slate-700 rounded-xl bg-slate-100/90 dark:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between "
                              title="La presentación principal equivale exactamente a 1 unidad base del inventario"
                            >
                              <span>1</span>
                              <span className="text-[10px] text-slate-400 font-sans font-normal">
                                {formData.unidad_medida_id || 'NIU'}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              Factor 1 (Unidad Base)
                            </span>
                          </div>
                        ) : (
                          <div>
                            <input
                              type="number"
                              min="1"
                              value={pres.multiplica_por || 1}
                              onChange={(e) => handlePresentacionChange(idx, 'multiplica_por', Math.max(1, Number(e.target.value)))}
                              className="w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 "
                            />
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 truncate">
                              = {pres.multiplica_por || 1} {formData.unidad_medida_id || 'NIU'} base
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Fila 2: Precios y Estado de la Presentación */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 items-start">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                          <span>Precio Costo (S/.) *</span>
                          {pErr.precio_costo && <span className="text-[11px] text-rose-500 font-semibold">{pErr.precio_costo}</span>}
                        </label>
                        <div className="relative group">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={pres.precio_costo}
                            onChange={(e) => handlePresentacionChange(idx, 'precio_costo', Number(e.target.value))}
                            onBlur={() => handleBlurPresentacion(idx, 'precio_costo')}
                            className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all  ${pErr.precio_costo ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20'}`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                          <span>Precio Venta (S/.) *</span>
                          {pErr.precio_venta && <span className="text-[11px] text-rose-500 font-semibold truncate">{pErr.precio_venta}</span>}
                        </label>
                        <div className="relative group">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            value={pres.precio_venta}
                            onChange={(e) => handlePresentacionChange(idx, 'precio_venta', Number(e.target.value))}
                            onBlur={() => handleBlurPresentacion(idx, 'precio_venta')}
                            className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all  pr-9 ${pErr.precio_venta || pErr.relacion_precios ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20'}`}
                          />
                          {(pErr.precio_venta || pErr.relacion_precios) && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-red-500 group-hover:opacity-100">
                              <ExclamationCircleIcon className="h-4 w-4" />
                              <span className="absolute bottom-full right-0 mb-1 hidden group-hover:block bg-red-950 text-white text-[10px] px-2 py-1 rounded shadow-lg whitespace-nowrap z-30">
                                {pErr.relacion_precios || pErr.precio_venta}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                          <span>Precio x Mayor (S/.)</span>
                          {pErr.precio_mayor && <span className="text-[11px] text-rose-500 font-semibold truncate">{pErr.precio_mayor}</span>}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={pres.precio_mayor}
                          onChange={(e) => handlePresentacionChange(idx, 'precio_mayor', Number(e.target.value))}
                          className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all  ${pErr.precio_mayor ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20'}`}
                        />
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            Cant. mín{Number(pres.precio_mayor || 0) > 0 ? ' *' : ''}:
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            required={Number(pres.precio_mayor || 0) > 0}
                            value={pres.cantidad_minima_mayor ?? 0}
                            onChange={(e) => handlePresentacionChange(idx, 'cantidad_minima_mayor', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                            title="Cantidad mínima requerida cuando Precio x Mayor > 0"
                            className={`w-full px-2 py-1 border rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none ${pErr.cantidad_minima_mayor ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:border-[#01a59c]'}`}
                          />
                        </div>
                        {pErr.cantidad_minima_mayor && (
                          <span className="text-[10px] text-rose-500 font-semibold block mt-0.5">
                            {pErr.cantidad_minima_mayor}
                          </span>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                          <span>Precio Especial (S/.)</span>
                          {pErr.precio_especial && <span className="text-[11px] text-rose-500 font-semibold truncate">{pErr.precio_especial}</span>}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={pres.precio_especial}
                          onChange={(e) => handlePresentacionChange(idx, 'precio_especial', Number(e.target.value))}
                          className={`w-full px-3.5 py-2.5 border-2 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all  ${pErr.precio_especial ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20'}`}
                        />
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            Cant. mín{Number(pres.precio_especial || 0) > 0 ? ' *' : ''}:
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            required={Number(pres.precio_especial || 0) > 0}
                            value={pres.cantidad_minima_especial ?? 0}
                            onChange={(e) => handlePresentacionChange(idx, 'cantidad_minima_especial', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                            title="Cantidad mínima requerida cuando Precio Especial > 0"
                            className={`w-full px-2 py-1 border rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none ${pErr.cantidad_minima_especial ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : 'bg-slate-50/60 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 focus:border-[#01a59c]'}`}
                          />
                        </div>
                        {pErr.cantidad_minima_especial && (
                          <span className="text-[10px] text-rose-500 font-semibold block mt-0.5">
                            {pErr.cantidad_minima_especial}
                          </span>
                        )}
                      </div>
                      {/* 
                      <div className="flex items-center pt-3 pl-2">
                        <label className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pres.activo}
                            onChange={(e) => handlePresentacionChange(idx, 'activo', e.target.checked)}
                            className="w-3.5 h-3.5 text-[#01a59c] rounded border-slate-300 focus:ring-[#01a59c]"
                          />
                          <span>Presentación Activa</span>
                        </label>
                      </div> */}
                    </div>
                  </div>
                )
              })}
            </div>

          </div>
        )}

      </form>
    </Modal>
  )
}
