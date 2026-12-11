import { useEffect, useMemo, useState } from 'react'
import {
  ChatBubbleLeftRightIcon,
  DocumentTextIcon,
  EyeIcon,
  EyeSlashIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  KeyIcon
} from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { useAuthStore } from '../../../store/useAuthStore.js'

const PLANTILLA_DEFS = [
  {
    key: 'COMPROBANTE',
    label: 'Comprobante General (Fallback)',
    placeholder: 'Hola {{cliente}}, le enviamos su {{tipo_documento}} {{serie_correlativo}} emitido el {{fecha_emision}} por un total de {{total}}. Gracias por su preferencia.'
  },
  {
    key: 'FACTURA',
    label: 'Factura Electrónica',
    placeholder: 'Estimado(a) {{cliente}}, adjuntamos su Factura {{serie_correlativo}} del {{fecha_emision}} por {{total}}.'
  },
  {
    key: 'BOLETA',
    label: 'Boleta de Venta',
    placeholder: 'Hola {{cliente}}, gracias por tu compra. Adjuntamos tu Boleta {{serie_correlativo}} por {{total}}.'
  },
  {
    key: 'NOTA_CREDITO',
    label: 'Nota de Crédito',
    placeholder: 'Estimado(a) {{cliente}}, le remitimos la Nota de Crédito {{serie_correlativo}} emitida el {{fecha_emision}} por {{total}}.'
  },
  {
    key: 'GUIA_REMISION',
    label: 'Guía de Remisión',
    placeholder: 'Hola {{cliente}}, enviamos su Guía de Remisión {{serie_correlativo}} emitida el {{fecha_emision}}.'
  },
  {
    key: 'VALE',
    label: 'Vale / Nota Interna',
    placeholder: 'Hola {{cliente}}, adjuntamos su Vale {{serie_correlativo}} del {{fecha_emision}} por {{total}}.'
  },
  {
    key: 'COBRANZA',
    label: 'Recordatorio de Cobranza (CxC)',
    placeholder: 'Hola {{cliente}}, le recordamos su comprobante {{serie_correlativo}} con fecha {{fecha_emision}} por {{total}}.'
  }
]

const PLANTILLA_VARIABLES = [
  '{{cliente}}',
  '{{tipo_documento}}',
  '{{serie_correlativo}}',
  '{{fecha_emision}}',
  '{{total}}'
]

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 transition-all'

function buildPlantillasState(rawJson = {}) {
  const source = rawJson && typeof rawJson === 'object' ? rawJson : {}
  const state = {}
  for (const def of PLANTILLA_DEFS) {
    const entry = source[def.key]
    if (typeof entry === 'string') {
      state[def.key] = { activa: true, contenido: entry }
    } else if (entry && typeof entry === 'object') {
      state[def.key] = {
        activa: entry.activa !== false,
        contenido: String(entry.contenido || '')
      }
    } else {
      state[def.key] = { activa: true, contenido: '' }
    }
  }
  return state
}

function resolveInitialAlcance(config, user) {
  if (config) {
    if (!config.empresa_id && !config.branch_id) return 'GLOBAL'
    if (config.branch_id) return 'SUCURSAL'
    return 'EMPRESA'
  }
  if (user?.es_super_admin) return 'EMPRESA'
  return user?.active_acceso?.branch_id || user?.branch_id ? 'SUCURSAL' : 'EMPRESA'
}

export default function ComunicacionConfigModal({
  isOpen,
  onClose,
  onSave,
  config = null,
  empresas = [],
  sucursales = [],
  saving = false,
  variant = 'inline'
}) {
  const { user } = useAuthStore()
  const esSuperAdmin = Boolean(user?.es_super_admin)
  const userEmpresaId = user?.active_acceso?.empresa_id || user?.empresa_id || ''
  const userBranchId = user?.active_acceso?.branch_id || user?.branch_id || ''

  const [activeTab, setActiveTab] = useState('conexion')
  const [selectedTplKey, setSelectedTplKey] = useState('COMPROBANTE')
  const [showApiKey, setShowApiKey] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const [formData, setFormData] = useState({
    alcance: 'EMPRESA',
    empresa_id: '',
    branch_id: '',
    url: '',
    instancia: 'admin',
    apikey: '',
    rate_limit_por_minuto: 15,
    ventana_anti_spam_horas: 48,
    activo: true
  })

  const [plantillas, setPlantillas] = useState(() => buildPlantillasState())

  useEffect(() => {
    if (!isOpen) return
    setActiveTab('conexion')
    setSelectedTplKey('COMPROBANTE')
    setShowApiKey(false)
    setSubmitted(false)

    const initialAlcance = resolveInitialAlcance(config, user)
    setFormData({
      alcance: initialAlcance,
      empresa_id: config?.empresa_id || userEmpresaId || '',
      branch_id: config?.branch_id || (initialAlcance === 'SUCURSAL' ? userBranchId : '') || '',
      url: config?.url || '',
      instancia: config?.instancia || 'admin',
      apikey: '',
      rate_limit_por_minuto: Number(config?.rate_limit_por_minuto || 15),
      ventana_anti_spam_horas: Number(config?.ventana_anti_spam_horas || 48),
      activo: config?.activo ?? true
    })
    setPlantillas(buildPlantillasState(config?.plantillas_jsonb))
  }, [isOpen, config, user, userEmpresaId, userBranchId])

  const alcanceOptions = useMemo(() => {
    const base = [
      { value: 'EMPRESA', label: 'Por Empresa', sublabel: 'Aplica a todas sus sucursales sin instancia propia' },
      { value: 'SUCURSAL', label: 'Por Sucursal', sublabel: 'Prioridad máxima para la sede seleccionada' }
    ]
    if (esSuperAdmin) {
      return [{ value: 'GLOBAL', label: 'Global del Sistema', sublabel: 'Fallback multi-tenant' }, ...base]
    }
    return base
  }, [esSuperAdmin])

  const empresaOptions = useMemo(
    () =>
      empresas.map((e) => ({
        value: e.id,
        label: e.razon_social || e.nombre_comercial,
        sublabel: e.ruc
      })),
    [empresas]
  )

  const sucursalOptions = useMemo(() => {
    const filtered = formData.empresa_id
      ? sucursales.filter((s) => String(s.empresa_id) === String(formData.empresa_id))
      : sucursales
    return filtered.map((s) => ({
      value: s.id,
      label: s.sucursal_nombre,
      sublabel: s.codigo_anexo || s.ruc
    }))
  }, [sucursales, formData.empresa_id])

  const validationErrors = useMemo(() => {
    const errs = {}
    if (!String(formData.url || '').trim()) errs.url = 'La URL base es obligatoria'
    if (!String(formData.instancia || '').trim()) errs.instancia = 'El nombre de instancia es obligatorio'
    if (!config?.id && !String(formData.apikey || '').trim()) errs.apikey = 'La API Key es obligatoria al crear'
    if (esSuperAdmin && formData.alcance === 'EMPRESA' && !formData.empresa_id) {
      errs.empresa_id = 'Selecciona una empresa'
    }
    if (esSuperAdmin && formData.alcance === 'SUCURSAL' && !formData.branch_id) {
      errs.branch_id = 'Selecciona una sucursal'
    }
    const rate = Number(formData.rate_limit_por_minuto)
    if (!Number.isFinite(rate) || rate < 1 || rate > 60) {
      errs.rate_limit_por_minuto = 'Debe estar entre 1 y 60'
    }
    const antiSpam = Number(formData.ventana_anti_spam_horas)
    if (!Number.isFinite(antiSpam) || antiSpam < 1) {
      errs.ventana_anti_spam_horas = 'Mínimo 1 hora'
    }
    return errs
  }, [formData, config, esSuperAdmin])

  const hasErrors = Object.keys(validationErrors).length > 0

  if (!isOpen) return null

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleAlcanceChange = (val) => {
    setFormData((prev) => {
      if (val === 'GLOBAL') {
        return { ...prev, alcance: val, empresa_id: '', branch_id: '' }
      }
      if (val === 'EMPRESA') {
        return { ...prev, alcance: val, empresa_id: prev.empresa_id || userEmpresaId || '', branch_id: '' }
      }
      return {
        ...prev,
        alcance: val,
        empresa_id: prev.empresa_id || userEmpresaId || '',
        branch_id: prev.branch_id || userBranchId || ''
      }
    })
  }

  const handleEmpresaChange = (val) => {
    setFormData((prev) => ({
      ...prev,
      empresa_id: val,
      branch_id: ''
    }))
  }

  const handlePlantillaChange = (key, field, value) => {
    setPlantillas((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value
      }
    }))
  }

  const handleInsertVariable = (variable) => {
    setPlantillas((prev) => {
      const current = prev[selectedTplKey]?.contenido || ''
      const sep = current && !current.endsWith(' ') ? ' ' : ''
      return {
        ...prev,
        [selectedTplKey]: {
          ...prev[selectedTplKey],
          contenido: `${current}${sep}${variable}`
        }
      }
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    setSubmitted(true)
    if (hasErrors) {
      setActiveTab('conexion')
      return
    }

    const existingExtraPlantillas = {}
    if (config?.plantillas_jsonb && typeof config.plantillas_jsonb === 'object') {
      const knownKeys = new Set(PLANTILLA_DEFS.map((d) => d.key))
      for (const [k, v] of Object.entries(config.plantillas_jsonb)) {
        if (!knownKeys.has(k)) existingExtraPlantillas[k] = v
      }
    }

    const plantillasPayload = { ...existingExtraPlantillas }
    for (const def of PLANTILLA_DEFS) {
      const entry = plantillas[def.key]
      const texto = String(entry?.contenido || '').trim()
      if (texto || entry?.activa === false) {
        plantillasPayload[def.key] = {
          activa: entry?.activa !== false,
          contenido: texto
        }
      }
    }

    const payload = {
      url: String(formData.url || '').trim(),
      instancia: String(formData.instancia || '').trim(),
      rate_limit_por_minuto: Math.max(1, Math.min(60, Number(formData.rate_limit_por_minuto || 15))),
      ventana_anti_spam_horas: Math.max(1, Number(formData.ventana_anti_spam_horas || 48)),
      activo: Boolean(formData.activo),
      plantillas_jsonb: plantillasPayload
    }

    const cleanKey = String(formData.apikey || '').trim()
    if (cleanKey) {
      payload.apikey = cleanKey
    }

    if (esSuperAdmin) {
      if (formData.alcance === 'GLOBAL') {
        payload.es_global = true
        payload.empresa_id = null
        payload.branch_id = null
      } else if (formData.alcance === 'EMPRESA') {
        payload.es_global = false
        payload.empresa_id = formData.empresa_id || null
        payload.branch_id = null
      } else {
        payload.es_global = false
        payload.empresa_id = formData.empresa_id || null
        payload.branch_id = formData.branch_id || null
      }
    } else if (!config?.id) {
      payload.empresa_id = userEmpresaId || null
      payload.branch_id = formData.alcance === 'SUCURSAL' ? (userBranchId || null) : null
    }

    onSave(payload)
  }

  const activeTplDef = PLANTILLA_DEFS.find((d) => d.key === selectedTplKey) || PLANTILLA_DEFS[0]
  const activeTplState = plantillas[activeTplDef.key] || { activa: true, contenido: '' }

  const configuredTemplatesCount = PLANTILLA_DEFS.filter(
    (d) => String(plantillas[d.key]?.contenido || '').trim().length > 0
  ).length

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={config ? 'Editar Instancia WhatsApp' : 'Nueva Instancia WhatsApp'}
      subtitle={
        config
          ? `Instancia "${config.instancia}" · Credenciales Evolution API y plantillas dinámicas`
          : 'Configura la conexión con Evolution API y las plantillas automáticas de mensajes'
      }
      confirmButtonId="comunicacion-config-form"
      confirmText={config ? 'Actualizar Instancia' : 'Guardar Instancia'}
      isProcessing={saving}
      maxWidth="max-w-4xl"
      variant={variant}
    >
      <form id="comunicacion-config-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Sub-header sticky con píldoras */}
        <div className="sticky -top-6 -mx-6 px-6 py-2.5 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md z-20 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('conexion')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'conexion'
                  ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ChatBubbleLeftRightIcon className="h-4 w-4" />
              <span>1. Conexión Evolution API</span>
              {submitted && hasErrors && (
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('plantillas')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'plantillas'
                  ? 'bg-white dark:bg-slate-900 text-[#01a59c] dark:text-teal-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <DocumentTextIcon className="h-4 w-4" />
              <span>2. Plantillas de Mensajes</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  activeTab === 'plantillas'
                    ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                    : 'bg-slate-300/60 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {configuredTemplatesCount}
              </span>
            </button>
          </div>
        </div>

        {submitted && hasErrors && (
          <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/50 rounded-xl flex items-start gap-2.5">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs text-red-700 dark:text-red-300">
              <p className="font-bold">Revisa los campos obligatorios antes de guardar:</p>
              <p className="mt-0.5">{Object.values(validationErrors).join(' · ')}</p>
            </div>
          </div>
        )}

        {activeTab === 'conexion' && (
          <div className="space-y-4">
            {/* Alcance Multi-Tenant */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={formData.alcance === 'GLOBAL' ? 'md:col-span-2' : ''}>
                <SearchableSelect
                  label="Alcance de Configuración *"
                  options={alcanceOptions}
                  value={formData.alcance}
                  onChange={handleAlcanceChange}
                  allowEmpty={false}
                  disabled={!esSuperAdmin && Boolean(config?.id)}
                />
              </div>

              {esSuperAdmin && formData.alcance !== 'GLOBAL' && (
                <div>
                  <SearchableSelect
                    label="Empresa *"
                    options={empresaOptions}
                    value={formData.empresa_id}
                    onChange={handleEmpresaChange}
                    placeholder="Seleccionar empresa..."
                    allowEmpty={false}
                    error={submitted ? validationErrors.empresa_id : ''}
                  />
                </div>
              )}

              {esSuperAdmin && formData.alcance === 'SUCURSAL' && (
                <div className="md:col-span-2">
                  <SearchableSelect
                    label="Sucursal *"
                    options={sucursalOptions}
                    value={formData.branch_id}
                    onChange={(val) => setFormData((prev) => ({ ...prev, branch_id: val }))}
                    placeholder="Seleccionar sucursal..."
                    allowEmpty={false}
                    error={submitted ? validationErrors.branch_id : ''}
                  />
                </div>
              )}

              {!esSuperAdmin && (
                <div className="flex items-end">
                  <div className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <InformationCircleIcon className="h-4 w-4 text-[#01a59c] shrink-0" />
                    <span>
                      {formData.alcance === 'SUCURSAL'
                        ? 'Se vinculará a la sucursal activa de tu sesión.'
                        : 'Se aplicará a toda tu empresa activa.'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Credenciales Evolution API */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between">
                  <span>URL Base del Servidor Evolution API *</span>
                  {submitted && validationErrors.url && (
                    <span className="text-[11px] text-rose-500 font-semibold">{validationErrors.url}</span>
                  )}
                </label>
                <input
                  type="url"
                  name="url"
                  value={formData.url}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                  placeholder="https://evolution.midominio.com"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Solo la URL base sin rutas finales; el sistema limpia automáticamente barras o endpoints pegados por error.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between">
                  <span>Nombre de Instancia *</span>
                  {submitted && validationErrors.instancia && (
                    <span className="text-[11px] text-rose-500 font-semibold">{validationErrors.instancia}</span>
                  )}
                </label>
                <input
                  type="text"
                  name="instancia"
                  value={formData.instancia}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                  placeholder="admin"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyIcon className="h-3.5 w-3.5 text-[#01a59c]" />
                    <span>API Key {config ? '(opcional al editar)' : '*'}</span>
                  </span>
                  {submitted && validationErrors.apikey && (
                    <span className="text-[11px] text-rose-500 font-semibold">{validationErrors.apikey}</span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    name="apikey"
                    value={formData.apikey}
                    onChange={handleChange}
                    autoComplete="new-password"
                    className={`${INPUT_CLASS} pr-10 font-mono`}
                    placeholder={config?.apikey_enmascarada ? `Actual: ${config.apikey_enmascarada} (dejar vacío para conservar)` : 'Ingresa tu apikey de Evolution'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    title={showApiKey ? 'Ocultar API Key' : 'Mostrar API Key'}
                  >
                    {showApiKey ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
                {config?.apikey_enmascarada && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
                    Clave guardada: {config.apikey_enmascarada} · Déjalo vacío para mantenerla intacta.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between">
                  <span>Límite Anti-Ban (mensajes / minuto)</span>
                  {submitted && validationErrors.rate_limit_por_minuto && (
                    <span className="text-[11px] text-rose-500 font-semibold">{validationErrors.rate_limit_por_minuto}</span>
                  )}
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  name="rate_limit_por_minuto"
                  value={formData.rate_limit_por_minuto}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between">
                  <span>Ventana Anti-Spam Automática (horas)</span>
                  {submitted && validationErrors.ventana_anti_spam_horas && (
                    <span className="text-[11px] text-rose-500 font-semibold">{validationErrors.ventana_anti_spam_horas}</span>
                  )}
                </label>
                <input
                  type="number"
                  min={1}
                  name="ventana_anti_spam_horas"
                  value={formData.ventana_anti_spam_horas}
                  onChange={handleChange}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <input
                type="checkbox"
                id="wa_config_activo"
                name="activo"
                checked={formData.activo}
                onChange={handleChange}
                className="h-4 w-4 rounded border-slate-300 text-[#01a59c] focus:ring-[#01a59c] cursor-pointer"
              />
              <label htmlFor="wa_config_activo" className="text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                Instancia activa para envío automático y manual de WhatsApp
              </label>
            </div>
          </div>
        )}

        {activeTab === 'plantillas' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Lista de tipos de plantilla */}
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                Tipos de Documento / Evento
              </p>
              {PLANTILLA_DEFS.map((def) => {
                const tpl = plantillas[def.key] || { activa: true, contenido: '' }
                const isSelected = selectedTplKey === def.key
                const hasContent = Boolean(String(tpl.contenido || '').trim())
                return (
                  <button
                    key={def.key}
                    type="button"
                    onClick={() => setSelectedTplKey(def.key)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'bg-teal-50 dark:bg-teal-950/40 border-[#01a59c] text-[#01a59c] dark:text-teal-300 font-bold'
                        : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{def.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono shrink-0 ${
                        hasContent
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                          : 'bg-slate-200/80 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                      }`}
                    >
                      {hasContent ? 'Personalizada' : 'Default'}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Editor de plantilla seleccionada */}
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white">{activeTplDef.label}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    Clave JSONB: {activeTplDef.key}
                  </p>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeTplState.activa !== false}
                    onChange={(e) => handlePlantillaChange(activeTplDef.key, 'activa', e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#01a59c] focus:ring-[#01a59c] cursor-pointer"
                  />
                  <span>Plantilla activa</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Contenido del mensaje
                </label>
                <textarea
                  rows={5}
                  value={activeTplState.contenido}
                  onChange={(e) => handlePlantillaChange(activeTplDef.key, 'contenido', e.target.value)}
                  placeholder={activeTplDef.placeholder}
                  className={`${INPUT_CLASS} resize-y`}
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Si se deja vacío, el sistema utilizará la plantilla estándar integrada automáticamente.
                </p>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  Variables dinámicas disponibles (clic para insertar):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PLANTILLA_VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleInsertVariable(v)}
                      className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-900/30 text-[#01a59c] dark:text-teal-300 border border-teal-200/80 dark:border-teal-800 text-xs font-mono hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors cursor-pointer"
                    >
                      + {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
