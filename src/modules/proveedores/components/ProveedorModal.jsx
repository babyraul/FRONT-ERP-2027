import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { SearchButton } from '../../../components/ui/ActionButtons.jsx'
import api from '../../../utils/api'
import { toast } from '../../../utils/toast'

const fieldCls =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 focus:outline-none transition-all text-sm font-medium dark:text-white placeholder:text-slate-400'

const labelCls = 'block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1'

export default function ProveedorModal({ isOpen, onClose, onSave, proveedor, isProcessing, variant = 'inline' }) {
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

  if (!isOpen) return null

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
      <form id="proveedor-form" onSubmit={handleSubmit} className="space-y-4 animate-in fade-in duration-150">
        {/* Datos Principales */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label className={labelCls}>RUC (11 dígitos) *</label>
            <div className="flex items-stretch gap-2">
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Teléfono / Celular</label>
            <input
              type="text"
              name="telefono"
              value={formData.telefono}
              onChange={handleChange}
              placeholder="999 999 999"
              className={fieldCls}
            />
          </div>
          <div>
            <label className={labelCls}>Correo Electrónico</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="ventas@proveedor.com"
              className={fieldCls}
            />
          </div>
        </div>
      </form>
    </Modal>
  )
}
