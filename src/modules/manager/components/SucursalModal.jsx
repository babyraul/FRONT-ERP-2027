import { useEffect, useMemo, useState } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import api from '../../../utils/api'
import { toast } from '../../../utils/toast'
import { empresaController } from '../controllers/empresa.js'

let ubigeosCache = null

export default function SucursalModal({ isOpen, onClose, onSave, sucursal, variant = 'modal' }) {
  const [empresas, setEmpresas] = useState([])
  const [ubigeos, setUbigeos] = useState(ubigeosCache || [])
  const [empresaError, setEmpresaError] = useState('')
  const [ubicacion, setUbicacion] = useState({
    departamento: '',
    provincia: '',
    distrito: ''
  })

  const [formData, setFormData] = useState({
    empresa_id: '',
    ruc: '',
    razon_social: '',
    nombre_comercial: '',
    sucursal_nombre: '',
    direccion: '',
    codigo_anexo: '0000',
    ubigeo: '',
    telefono1: '',
    email1: '',
    activo: true
  })

  // Cargar empresas y catálogo de ubigeos
  useEffect(() => {
    if (!isOpen) return
    empresaController.getAll().then(res => {
      if (res.success) setEmpresas(res.data)
    })

    if (ubigeosCache) {
      setUbigeos(ubigeosCache)
      return
    }
    api.get('/utils/ubigeo')
      .then(res => {
        const rows = res.data?.data || []
        ubigeosCache = rows
        setUbigeos(rows)
      })
      .catch(() => {
        toast.error('No se pudo cargar el catálogo de ubigeos')
      })
  }, [isOpen])

  useEffect(() => {
    setEmpresaError('')
    if (sucursal) {
      setFormData({
        empresa_id: sucursal.empresa_id || '',
        ruc: sucursal.ruc || '',
        razon_social: sucursal.razon_social || '',
        nombre_comercial: sucursal.nombre_comercial || '',
        sucursal_nombre: sucursal.sucursal_nombre || '',
        direccion: sucursal.direccion || '',
        codigo_anexo: sucursal.codigo_anexo || '0000',
        ubigeo: sucursal.ubigeo || '',
        telefono1: sucursal.telefono1 || '',
        email1: sucursal.email1 || '',
        activo: sucursal.activo ?? true
      })
    } else {
      setFormData({
        empresa_id: '', ruc: '', razon_social: '', nombre_comercial: '',
        sucursal_nombre: '', direccion: '', codigo_anexo: '0000', ubigeo: '',
        telefono1: '', email1: '', activo: true
      })
    }
  }, [sucursal, isOpen])

  // Sincronizar ubicación (departamento, provincia, distrito) al abrir o cuando cargan los ubigeos
  useEffect(() => {
    if (!isOpen) return
    if (sucursal?.ubigeo && ubigeos.length > 0) {
      const match = ubigeos.find(u => u.codigo === String(sucursal.ubigeo))
      if (match) {
        setUbicacion({
          departamento: match.departamento,
          provincia: match.provincia,
          distrito: match.distrito
        })
        return
      }
    }
    if (!sucursal?.ubigeo) {
      setUbicacion({ departamento: '', provincia: '', distrito: '' })
    }
  }, [sucursal, ubigeos, isOpen])

  const empresaOptions = useMemo(
    () => empresas.map(emp => ({
      value: emp.id,
      label: emp.razon_social,
      sublabel: `RUC: ${emp.ruc}`
    })),
    [empresas]
  )

  const departamentoOptions = useMemo(() => {
    const unique = [...new Set(ubigeos.map(u => u.departamento))]
    return unique.map(dep => ({ value: dep, label: dep }))
  }, [ubigeos])

  const provinciaOptions = useMemo(() => {
    if (!ubicacion.departamento) return []
    const unique = [...new Set(
      ubigeos
        .filter(u => u.departamento === ubicacion.departamento)
        .map(u => u.provincia)
    )]
    return unique.map(prov => ({ value: prov, label: prov }))
  }, [ubigeos, ubicacion.departamento])

  const distritoOptions = useMemo(() => {
    if (!ubicacion.departamento || !ubicacion.provincia) return []
    return ubigeos
      .filter(u => u.departamento === ubicacion.departamento && u.provincia === ubicacion.provincia)
      .map(u => ({ value: u.distrito, label: u.distrito, sublabel: u.codigo }))
  }, [ubigeos, ubicacion.departamento, ubicacion.provincia])

  if (!isOpen) return null

  const handleEmpresaChange = (value) => {
    setEmpresaError('')
    const selectedEmpresa = empresas.find(emp => String(emp.id) === String(value))
    if (selectedEmpresa) {
      setFormData(prev => ({
        ...prev,
        empresa_id: value,
        ruc: selectedEmpresa.ruc || '',
        razon_social: selectedEmpresa.razon_social || '',
        nombre_comercial: selectedEmpresa.nombre_comercial || ''
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        empresa_id: value,
        ruc: '',
        razon_social: '',
        nombre_comercial: ''
      }))
    }
  }

  const handleDepartamentoChange = (dep) => {
    setUbicacion({ departamento: dep, provincia: '', distrito: '' })
    setFormData(prev => ({ ...prev, ubigeo: '' }))
  }

  const handleProvinciaChange = (prov) => {
    setUbicacion(prev => ({ ...prev, provincia: prov, distrito: '' }))
    setFormData(prev => ({ ...prev, ubigeo: '' }))
  }

  const handleDistritoChange = (dist) => {
    setUbicacion(prev => ({ ...prev, distrito: dist }))
    const match = ubigeos.find(
      u => u.departamento === ubicacion.departamento &&
        u.provincia === ubicacion.provincia &&
        u.distrito === dist
    )
    setFormData(prev => ({ ...prev, ubigeo: match?.codigo || '' }))
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!formData.empresa_id) {
      setEmpresaError('Requerido')
      toast.error('Seleccione una empresa principal')
      return
    }
    onSave(formData)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={sucursal ? 'Editar Sucursal' : 'Nueva Sucursal'}
      confirmButtonId="sucursal-form"
      maxWidth="max-w-3xl"
      variant={variant}
    >
      <form id="sucursal-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div className="md:col-span-2">
            <SearchableSelect
              label="Empresa Principal *"
              options={empresaOptions}
              value={formData.empresa_id}
              onChange={handleEmpresaChange}
              placeholder="Seleccione una empresa..."
              allowEmpty={false}
              error={empresaError}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre de Sucursal *</label>
            <input required type="text" name="sucursal_nombre" value={formData.sucursal_nombre} onChange={handleChange} className="input-field" placeholder="Sede Principal, Sede Norte..." />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Código Anexo (SUNAT)</label>
            <input type="text" name="codigo_anexo" maxLength="4" value={formData.codigo_anexo} onChange={handleChange} className="input-field" placeholder="0000" />
          </div>

          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Ubicación (Ubigeo)</span>
              {formData.ubigeo && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-teal-50 dark:bg-teal-950/40 text-[#01a59c] dark:text-teal-400 border border-teal-200 dark:border-teal-800">
                  Ubigeo: {formData.ubigeo}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <SearchableSelect
                label="Departamento"
                options={departamentoOptions}
                value={ubicacion.departamento}
                onChange={handleDepartamentoChange}
                placeholder="Seleccione departamento..."
                allowEmpty={false}
              />
              <SearchableSelect
                label="Provincia"
                options={provinciaOptions}
                value={ubicacion.provincia}
                onChange={handleProvinciaChange}
                placeholder="Seleccione provincia..."
                allowEmpty={false}
                disabled={!ubicacion.departamento}
              />
              <SearchableSelect
                label="Distrito"
                options={distritoOptions}
                value={ubicacion.distrito}
                onChange={handleDistritoChange}
                placeholder="Seleccione distrito..."
                allowEmpty={false}
                disabled={!ubicacion.provincia}
              />
            </div>
          </div>

        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Dirección *</label>
            <input required type="text" name="direccion" value={formData.direccion} onChange={handleChange} className="input-field" placeholder="Dirección de la sucursal" />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Teléfono</label>
            <input type="text" name="telefono1" value={formData.telefono1} onChange={handleChange} className="input-field" placeholder="999 999 999" />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Email</label>
            <input type="email" name="email1" value={formData.email1} onChange={handleChange} className="input-field" placeholder="sucursal@empresa.com" />
          </div>
        </div>
      </form>
    </Modal>
  )
}
