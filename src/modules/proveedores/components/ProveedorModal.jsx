import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { SearchButton } from '../../../components/ui/ActionButtons.jsx'
import api from '../../../utils/api'
import { toast } from '../../../utils/toast'

export default function ProveedorModal({ isOpen, onClose, onSave, proveedor, isProcessing, variant = 'modal' }) {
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
  const [isSearching, setIsSearching] = useState(false)

  useEffect(() => {
    if (proveedor) {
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

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSearchRuc = async () => {
    const rucClean = formData.ruc?.trim()
    if (!rucClean || rucClean.length !== 11) {
      toast.error('Ingrese un RUC válido de 11 dígitos')
      return
    }

    setIsSearching(true)
    try {
      const response = await api.get(`/utils/consulta-documento/RUC/${rucClean}`)
      const data = response.data

      if (data && !data.error) {
        setFormData((prev) => ({
          ...prev,
          razon_social: data.name || data.razonSocial || prev.razon_social,
          nombre_comercial: data.nombreComercial || data.name || prev.nombre_comercial,
          direccion: data.address || data.direccion || prev.direccion,
          ubigeo: data.ubigeo || prev.ubigeo
        }))
        toast.success('Datos de SUNAT obtenidos correctamente')
      } else {
        toast.error('No se encontraron datos para este RUC')
      }
    } catch (error) {
      toast.error('Error al consultar RUC en SUNAT')
      console.error(error)
    } finally {
      setIsSearching(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!formData.ruc || formData.ruc.trim().length !== 11) {
      toast.error('El RUC debe tener 11 dígitos')
      return
    }
    if (!formData.razon_social || formData.razon_social.trim() === '') {
      toast.error('La razón social es obligatoria')
      return
    }
    onSave(formData)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      title={proveedor ? 'Editar Proveedor' : 'Nuevo Proveedor'}
      subtitle={
        proveedor
          ? 'Modifique los datos comerciales y de contacto del proveedor.'
          : 'Complete los datos principales del proveedor (clasificado como Mercadería por defecto).'
      }
      confirmButtonId="proveedor-form"
      confirmText={proveedor ? 'Actualizar Proveedor' : 'Guardar Proveedor'}
      isProcessing={isProcessing}
      size="2xl"
      maxWidth="max-w-3xl"
    >
      <form id="proveedor-form" onSubmit={handleSubmit} className="space-y-5">

        {/* Identificación y RUC */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Datos Principales
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="md:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                RUC <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  type="text"
                  name="ruc"
                  maxLength="11"
                  value={formData.ruc}
                  onChange={handleChange}
                  placeholder="20XXXXXXXXX"
                  className="input-field flex-1 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={handleSearchRuc}
                  disabled={isSearching}
                  className="btn-secondary px-3 flex items-center justify-center shrink-0 disabled:opacity-50"
                  title="Consultar en SUNAT"
                >
                  <MagnifyingGlassIcon className={`h-4 w-4 ${isSearching ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Razón Social <span className="text-red-500">*</span>
              </label>
              <input
                required
                type="text"
                name="ruc"
                maxLength={11}
                value={formData.ruc}
                onChange={(e) => setFormData((p) => ({ ...p, ruc: e.target.value.replace(/\D/g, '') }))}
                placeholder="20XXXXXXXXX"
                className={`${fieldCls} font-mono`}
              />
              <SearchButton
                onClick={handleSearchRuc}
                loading={isSearching}
                title="Consultar RUC en SUNAT"
                className="px-3.5"
              />
            </div>
          </div>

          <div className="md:col-span-7">
            <label className={labelCls}>Razón Social *</label>
            <input
              required
              type="text"
              name="razon_social"
              value={formData.razon_social}
              onChange={handleChange}
              placeholder="Nombre o Razón Social completa"
              className={fieldCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Nombre Comercial</label>
            <input
              type="text"
              name="nombre_comercial"
              value={formData.nombre_comercial}
              onChange={handleChange}
              placeholder="Nombre comercial / Marca"
              className={fieldCls}
            />
          </div>
          <div>
            <label className={labelCls}>Persona de Contacto</label>
            <input
              type="text"
              name="persona_contacto"
              value={formData.persona_contacto}
              onChange={handleChange}
              placeholder="Ej. Juan Pérez"
              className={fieldCls}
            />
          </div>
        </div>

        {/* Ubicación */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-9">
            <label className={labelCls}>Dirección Fiscal</label>
            <input
              type="text"
              name="direccion"
              value={formData.direccion}
              onChange={handleChange}
              placeholder="Av. / Jr. / Calle y número"
              className={fieldCls}
            />
          </div>
          <div className="md:col-span-3">
            <label className={labelCls}>Ubigeo</label>
            <input
              type="text"
              name="ubigeo"
              maxLength={6}
              value={formData.ubigeo}
              onChange={handleChange}
              placeholder="150101"
              className={`${fieldCls} font-mono`}
            />
          </div>
        </div>

        {/* Contacto */}
        <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Contacto Comercial
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Teléfono / Celular
              </label>
              <input
                type="text"
                name="telefono"
                value={formData.telefono}
                onChange={handleChange}
                placeholder="999 999 999"
                className="input-field text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Correo Electrónico
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="ventas@proveedor.com"
                className="input-field text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Persona de Contacto
              </label>
              <input
                type="text"
                name="persona_contacto"
                value={formData.persona_contacto}
                onChange={handleChange}
                placeholder="Ej. Juan Pérez"
                className="input-field text-sm"
              />
            </div>
          </div>
        </div>

        {/* Clasificación de Operaciones */}
        <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Clasificación de Operaciones
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Defina los tipos de operaciones y adquisiciones permitidas para este proveedor
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Mercadería */}
            <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_mercaderia
                ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800 shadow-2xs'
                : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}>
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
                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]"></div>
              </div>
            </label>

            {/* Servicio */}
            <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_servicio
                ? 'bg-blue-50/60 dark:bg-blue-950/20 border-blue-300 dark:border-blue-800 shadow-2xs'
                : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}>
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
                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]"></div>
              </div>
            </label>

            {/* Activo Fijo */}
            <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_activo
                ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800 shadow-2xs'
                : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}>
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
                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]"></div>
              </div>
            </label>

            {/* Comisiones */}
            <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer select-none ${formData.es_comisiones
                ? 'bg-purple-50/60 dark:bg-purple-950/20 border-purple-300 dark:border-purple-800 shadow-2xs'
                : 'bg-white dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}>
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
                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-[#01a59c]"></div>
              </div>
            </label>
          </div>
        </div>

      </form>
    </Modal>
  )
}
