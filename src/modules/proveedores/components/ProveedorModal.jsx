import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MagnifyingGlassIcon,
  BuildingOffice2Icon,
  MapPinIcon,
  PhoneIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  TagIcon
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import api from '../../../utils/api'
import { toast } from '../../../utils/toast'

export default function ProveedorModal({ isOpen, onClose, onSave, proveedor, isProcessing, variant = 'modal' }) {
  const [activeTab, setActiveTab] = useState('principal') // 'principal' | 'adicional'
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [sunatRucConsultado, setSunatRucConsultado] = useState(null)
  const [sunatError, setSunatError] = useState('')
  const latestRucRef = useRef('')

  const [formData, setFormData] = useState({
    ruc: '',
    razon_social: '',
    nombre_comercial: '',
    direccion: '',
    ubigeo: '',
    telefono: '',
    email: '',
    persona_contacto: '',
    es_mercaderia: true,
    es_servicio: false,
    es_activo: false,
    es_comisiones: false,
    activo: true
  })

  useEffect(() => {
    setActiveTab('principal')
    setTouched({})
    setSubmitted(false)
    setSunatRucConsultado(null)
    setSunatError('')

    if (proveedor) {
      latestRucRef.current = proveedor.ruc ? String(proveedor.ruc).trim() : ''
      setFormData({
        ruc: proveedor.ruc || '',
        razon_social: proveedor.razon_social || '',
        nombre_comercial: proveedor.nombre_comercial || '',
        direccion: proveedor.direccion || '',
        ubigeo: proveedor.ubigeo || '',
        telefono: proveedor.telefono || '',
        email: proveedor.email || '',
        persona_contacto: proveedor.persona_contacto || '',
        es_mercaderia: proveedor.es_mercaderia ?? true,
        es_servicio: proveedor.es_servicio ?? false,
        es_activo: proveedor.es_activo ?? false,
        es_comisiones: proveedor.es_comisiones ?? false,
        activo: proveedor.activo ?? true
      })
    } else {
      latestRucRef.current = ''
      setFormData({
        ruc: '',
        razon_social: '',
        nombre_comercial: '',
        direccion: '',
        ubigeo: '',
        telefono: '',
        email: '',
        persona_contacto: '',
        es_mercaderia: true,
        es_servicio: false,
        es_activo: false,
        es_comisiones: false,
        activo: true
      })
    }
  }, [proveedor, isOpen])

  const errors = useMemo(() => {
    const errs = {
      ruc: '',
      razon_social: '',
      ubigeo: '',
      email: ''
    }

    const rucTrim = formData.ruc.trim()
    if (!rucTrim) {
      errs.ruc = 'El RUC es obligatorio.'
    } else if (!/^\d{11}$/.test(rucTrim)) {
      errs.ruc = 'El RUC debe tener 11 dígitos.'
    } else if (sunatError) {
      errs.ruc = sunatError
    }

    if (!formData.razon_social.trim()) {
      errs.razon_social = 'La razón social es obligatoria.'
    }

    const ubigeoTrim = formData.ubigeo.trim()
    if (ubigeoTrim && ubigeoTrim !== '-' && !/^\d{6}$/.test(ubigeoTrim)) {
      errs.ubigeo = 'El ubigeo debe tener 6 dígitos, "-" o quedar vacío.'
    }

    const emailTrim = formData.email.trim()
    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      errs.email = 'Ingrese un correo electrónico válido.'
    }

    return errs
  }, [formData.ruc, formData.razon_social, formData.ubigeo, formData.email, sunatError])

  const hasPrincipalErrors = Boolean(errors.ruc || errors.razon_social)
  const hasAdicionalErrors = Boolean(errors.ubigeo || errors.email)
  const hasErrors = hasPrincipalErrors || hasAdicionalErrors

  const adicionalesCompletos = useMemo(() => {
    return [
      formData.direccion,
      formData.ubigeo,
      formData.telefono,
      formData.email,
      formData.persona_contacto
    ].filter((val) => {
      const trimmed = String(val || '').trim()
      return trimmed !== '' && trimmed !== '-'
    }).length
  }, [formData.direccion, formData.ubigeo, formData.telefono, formData.email, formData.persona_contacto])

  const handleBlurField = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }))
  }

  const handleRucChange = (e) => {
    const nextRuc = e.target.value.replace(/\D/g, '')
    latestRucRef.current = nextRuc
    setSunatError('')

    if (sunatRucConsultado && nextRuc !== sunatRucConsultado) {
      setSunatRucConsultado(null)
      setFormData((prev) => ({
        ...prev,
        ruc: nextRuc,
        razon_social: '',
        nombre_comercial: '',
        direccion: '',
        ubigeo: ''
      }))
    } else {
      setFormData((prev) => ({ ...prev, ruc: nextRuc }))
    }
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    if (name === 'razon_social' && sunatError) {
      setSunatError('')
    }
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSearchRuc = async () => {
    if (isSearching) return

    const rucClean = formData.ruc?.trim() || ''
    if (!/^\d{11}$/.test(rucClean)) {
      setTouched((prev) => ({ ...prev, ruc: true }))
      setSunatError('El RUC debe tener 11 dígitos.')
      if (sunatRucConsultado && sunatRucConsultado !== rucClean) {
        setSunatRucConsultado(null)
        setFormData((prev) => ({
          ...prev,
          razon_social: '',
          nombre_comercial: '',
          direccion: '',
          ubigeo: ''
        }))
      }
      toast.error('Ingrese un RUC válido de 11 dígitos')
      return
    }

    setSunatError('')
    setIsSearching(true)
    try {
      const response = await api.get(`/utils/consulta-documento/RUC/${rucClean}`)
      if (latestRucRef.current !== rucClean) return

      const data = response.data
      if (data && !data.error) {
        setSunatRucConsultado(rucClean)
        setSunatError('')
        setFormData((prev) => ({
          ...prev,
          razon_social: data.name || data.razonSocial || '',
          nombre_comercial: data.nombreComercial || data.name || '',
          direccion: data.address || data.direccion || '',
          ubigeo: data.ubigeo || ''
        }))
        toast.success('Datos de SUNAT obtenidos correctamente')
      } else {
        setTouched((prev) => ({ ...prev, ruc: true }))
        setSunatError('No se encontraron datos en SUNAT para este RUC.')
        if (sunatRucConsultado && sunatRucConsultado !== rucClean) {
          setSunatRucConsultado(null)
          setFormData((prev) => ({
            ...prev,
            razon_social: '',
            nombre_comercial: '',
            direccion: '',
            ubigeo: ''
          }))
        }
        toast.error('No se encontraron datos para este RUC')
      }
    } catch (error) {
      if (latestRucRef.current !== rucClean) return

      setTouched((prev) => ({ ...prev, ruc: true }))
      setSunatError('Error al consultar RUC en SUNAT.')
      if (sunatRucConsultado && sunatRucConsultado !== rucClean) {
        setSunatRucConsultado(null)
        setFormData((prev) => ({
          ...prev,
          razon_social: '',
          nombre_comercial: '',
          direccion: '',
          ubigeo: ''
        }))
      }
      toast.error('Error al consultar RUC en SUNAT')
      console.error(error)
    } finally {
      setIsSearching(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (isSearching || isProcessing) return

    setSubmitted(true)

    const rucTrim = formData.ruc.trim()
    if (hasErrors || !/^\d{11}$/.test(rucTrim) || !formData.razon_social.trim() || Boolean(sunatError)) {
      if (hasPrincipalErrors || !/^\d{11}$/.test(rucTrim) || !formData.razon_social.trim() || Boolean(sunatError)) {
        setActiveTab('principal')
      } else if (hasAdicionalErrors) {
        setActiveTab('adicional')
      }
      toast.error('Revise los campos resaltados antes de guardar')
      return
    }

    onSave(formData)
  }

  const showRucError = Boolean((submitted || touched.ruc) && errors.ruc)
  const showRazonError = Boolean((submitted || touched.razon_social) && errors.razon_social)
  const showUbigeoError = Boolean((submitted || touched.ubigeo) && errors.ubigeo)
  const showEmailError = Boolean((submitted || touched.email) && errors.email)

  const hasVisiblePrincipalErrors = showRucError || showRazonError
  const hasVisibleAdicionalErrors = showUbigeoError || showEmailError
  const visibleErroresCount = [showRucError, showRazonError, showUbigeoError, showEmailError].filter(Boolean).length
  const showErrorBanner = !isSearching && visibleErroresCount > 0

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      title={proveedor ? 'Editar Proveedor' : 'Nuevo Proveedor'}
      subtitle={
        proveedor ? (
          <span className="flex items-center gap-2">
            <span className="text-xs text-slate-700 dark:text-slate-300 font-bold">
              {proveedor.ruc} - {proveedor.razon_social}
            </span>
          </span>
        ) : (
          'Complete los datos principales del proveedor (clasificado como Mercadería por defecto).'
        )
      }
      confirmButtonId="proveedor-form"
      confirmText={proveedor ? 'Actualizar Proveedor' : 'Guardar Proveedor'}
      isProcessing={isProcessing}
      size="2xl"
      maxWidth="max-w-3xl w-full"
    >
      <form id="proveedor-form" onSubmit={handleSubmit} noValidate className="space-y-4">

        {/* ── NAVEGACIÓN TIPO FIXED SUB-HEADER ── */}
        <div className="sticky -top-6 -mx-6 px-6 py-2.5 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md z-20 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('principal')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'principal'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <BuildingOffice2Icon className="h-4 w-4" />
              <span>1. Datos Principales</span>
              {hasVisiblePrincipalErrors && (
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" title="Hay campos con error en esta sección" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('adicional')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${activeTab === 'adicional'
                ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
            >
              <MapPinIcon className="h-4 w-4" />
              <span>2. Datos Adicionales</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'adicional'
                  ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                  : 'bg-slate-300/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
              >
                {adicionalesCompletos}/5
              </span>
              {hasVisibleAdicionalErrors && (
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" title="Hay errores en los datos adicionales" />
              )}
            </button>
          </div>
        </div>

        {/* ── BANNER DE ALERTA DINÁMICO EN CASO DE ERRORES ── */}
        {showErrorBanner && (
          <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 rounded-xl flex items-start gap-2.5 animate-in fade-in duration-200">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-bold text-red-800 dark:text-red-300">
                {visibleErroresCount === 1
                  ? 'Se detectó 1 observación en el formulario:'
                  : `Se detectaron ${visibleErroresCount} observaciones en el formulario:`}
              </span>
              <p className="text-red-600 dark:text-red-400 mt-0.5">
                {hasVisiblePrincipalErrors && 'Revisa el RUC o la razón social en la pestaña "1. Datos Principales". '}
                {hasVisibleAdicionalErrors && 'Revisa el ubigeo o correo electrónico en la pestaña "2. Datos Adicionales".'}
              </p>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SECCIÓN 1: DATOS PRINCIPALES
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'principal' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="space-y-3.5">
              {/* 1. RUC + Consulta SUNAT */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                  <span>RUC (11 dígitos) *</span>
                  {showRucError ? (
                    <span className="text-[11px] text-rose-500 font-semibold flex items-center gap-1 animate-pulse">
                      <ExclamationCircleIcon className="h-3.5 w-3.5" />
                      {errors.ruc}
                    </span>
                  ) : (
                    sunatRucConsultado &&
                    sunatRucConsultado === formData.ruc.trim() && (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                        <CheckCircleIcon className="h-3.5 w-3.5" />
                        Verificado en SUNAT
                      </span>
                    )
                  )}
                </label>
                <div className="flex items-stretch gap-2">
                  <div className="relative flex-1">
                    <input
                      required
                      type="text"
                      name="ruc"
                      maxLength={11}
                      value={formData.ruc}
                      onChange={handleRucChange}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleSearchRuc()
                        }
                      }}
                      onBlur={() => handleBlurField('ruc')}
                      placeholder="Ej. 20100047218"
                      className={`input-field ${showRucError ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : ''}`}
                    />
                  </div>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleSearchRuc}
                    disabled={isSearching}
                    className="bg-[#01a59c] hover:bg-[#018e86] text-white px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer shadow-sm transition-colors"
                    title="Consultar RUC en SUNAT"
                  >
                    <MagnifyingGlassIcon className={`h-4 w-4 ${isSearching ? 'animate-spin' : ''}`} />
                    <span>SUNAT</span>
                  </button>
                </div>
              </div>

              {/* 2. Razón Social */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-2">
                  <span>Razón Social *</span>
                  {showRazonError && (
                    <span className="text-[11px] text-rose-500 font-semibold flex items-center gap-1 animate-pulse">
                      <ExclamationCircleIcon className="h-3.5 w-3.5" />
                      {errors.razon_social}
                    </span>
                  )}
                </label>
                <input
                  required
                  type="text"
                  name="razon_social"
                  value={formData.razon_social}
                  onChange={handleChange}
                  onBlur={() => handleBlurField('razon_social')}
                  placeholder="Nombre o Razón Social completa"
                  className={`input-field ${showRazonError ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : ''}`}
                />
              </div>

              {/* 3. Nombre Comercial */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Nombre Comercial</label>
                <input
                  type="text"
                  name="nombre_comercial"
                  value={formData.nombre_comercial}
                  onChange={handleChange}
                  placeholder="Nombre comercial / Marca"
                  className="input-field"
                />
              </div>
            </div>


          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════
            SECCIÓN 2: DATOS ADICIONALES
        ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'adicional' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Cabecera informativa */}
            <div className="p-3.5 bg-teal-50/50 dark:bg-teal-950/20 rounded-2xl border border-teal-100 dark:border-teal-900/40">
              <h3 className="text-xs font-bold text-[#01a59c] dark:text-teal-400 uppercase tracking-wider flex items-center gap-2">
                <MapPinIcon className="h-4 w-4" />
                <span>Ubicación Fiscal y Contacto Comercial</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Información complementaria de dirección, ubigeo y contacto del proveedor (opcional). Al consultar el RUC en SUNAT, la dirección y ubigeo se completan automáticamente.
              </p>
            </div>

            {/* Card 1: Ubicación Fiscal */}
            <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <MapPinIcon className="h-4 w-4 text-[#01a59c]" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Ubicación Fiscal
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Dirección Fiscal</label>
                  <input
                    type="text"
                    name="direccion"
                    value={formData.direccion}
                    onChange={handleChange}
                    placeholder="Av. / Jr. / Calle y número"
                    className="input-field"
                  />
                </div>

                <div className="md:col-span-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-1">
                    <span>Ubigeo</span>
                    {showUbigeoError && (
                      <span className="text-[10px] text-rose-500 font-semibold">{errors.ubigeo}</span>
                    )}
                  </label>
                  <input
                    type="text"
                    name="ubigeo"
                    maxLength={6}
                    value={formData.ubigeo}
                    onChange={(e) => {
                      const raw = e.target.value.trim()
                      const clean = raw === '-' ? '-' : raw.replace(/\D/g, '').slice(0, 6)
                      setFormData((prev) => ({ ...prev, ubigeo: clean }))
                    }}
                    onBlur={() => handleBlurField('ubigeo')}
                    placeholder="150101"
                    className={`input-field ${showUbigeoError ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : ''}`}
                  />
                </div>
              </div>
            </div>

            {/* Card 2: Contacto Comercial */}
            <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <PhoneIcon className="h-4 w-4 text-[#01a59c]" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  Contacto Comercial
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Teléfono / Celular</label>
                  <input
                    type="text"
                    name="telefono"
                    value={formData.telefono}
                    onChange={handleChange}
                    placeholder="999 999 999"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between gap-1">
                    <span>Correo Electrónico</span>
                    {showEmailError && (
                      <span className="text-[10px] text-rose-500 font-semibold truncate">
                        {errors.email}
                      </span>
                    )}
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={() => handleBlurField('email')}
                    placeholder="ventas@proveedor.com"
                    className={`input-field ${showEmailError ? 'bg-rose-50/20 border-rose-400 dark:border-rose-500/80 ring-2 ring-rose-400/20' : ''}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Persona de Contacto</label>
                  <input
                    type="text"
                    name="persona_contacto"
                    value={formData.persona_contacto}
                    onChange={handleChange}
                    placeholder="Ej. Juan Pérez"
                    className="input-field"
                  />
                </div>
              </div>
            </div>
            {/* Clasificación de Operaciones */}
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 shrink-0">
                  <TagIcon className="h-4 w-4 text-[#01a59c]" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                    Clasificación de Operaciones
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Defina los tipos de operaciones y adquisiciones permitidas para este proveedor.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Mercadería */}
                <label
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_mercaderia
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800 shadow-sm'
                    : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                >
                  <div className="pr-3">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                      Mercadería
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Bienes para inventario y comercialización
                    </span>
                  </div>
                  <div className="relative inline-flex items-center shrink-0">
                    <input
                      type="checkbox"
                      name="es_mercaderia"
                      checked={formData.es_mercaderia}
                      onChange={handleChange}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]" />
                  </div>
                </label>

                {/* Servicio */}
                <label
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_servicio
                    ? 'bg-blue-50/60 dark:bg-blue-950/20 border-blue-300 dark:border-blue-800 shadow-sm'
                    : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                >
                  <div className="pr-3">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                      Servicio
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Prestaciones de servicios y gastos operativos
                    </span>
                  </div>
                  <div className="relative inline-flex items-center shrink-0">
                    <input
                      type="checkbox"
                      name="es_servicio"
                      checked={formData.es_servicio}
                      onChange={handleChange}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]" />
                  </div>
                </label>

                {/* Activo Fijo */}
                <label
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_activo
                    ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800 shadow-sm'
                    : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                >
                  <div className="pr-3">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                      Activo Fijo
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Maquinaria, equipos y activos tangibles
                    </span>
                  </div>
                  <div className="relative inline-flex items-center shrink-0">
                    <input
                      type="checkbox"
                      name="es_activo"
                      checked={formData.es_activo}
                      onChange={handleChange}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]" />
                  </div>
                </label>

                {/* Comisiones */}
                <label
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_comisiones
                    ? 'bg-purple-50/60 dark:bg-purple-950/20 border-purple-300 dark:border-purple-800 shadow-sm'
                    : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                >
                  <div className="pr-3">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                      Comisiones
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Comisiones comerciales o intermediaciones
                    </span>
                  </div>
                  <div className="relative inline-flex items-center shrink-0">
                    <input
                      type="checkbox"
                      name="es_comisiones"
                      checked={formData.es_comisiones}
                      onChange={handleChange}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]" />
                  </div>
                </label>
              </div>
            </div>
          </div>
        )}

      </form>
    </Modal>
  )
}
