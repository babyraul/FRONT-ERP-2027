import { useEffect, useMemo, useState } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { sucursalController } from '../controllers/sucursal.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { toast } from '../../../utils/toast'

export default function AlmacenModal({ isOpen, onClose, onSave, almacen, variant = 'modal' }) {
  const { user } = useAuthStore()
  const [sucursales, setSucursales] = useState([])
  const [branchError, setBranchError] = useState('')
  const [formData, setFormData] = useState({
    branch_id: '',
    nombre: '',
    direccion: '',
    codigo: '',
    es_principal: false,
    activo: true
  })

  useEffect(() => {
    if (!isOpen) return
    sucursalController.getAll().then(res => {
      if (res.success) setSucursales(res.data)
    })
  }, [isOpen])

  useEffect(() => {
    setBranchError('')
    if (almacen) {
      setFormData({
        branch_id: almacen.branch_id || '',
        nombre: almacen.nombre || '',
        direccion: almacen.direccion || '',
        codigo: almacen.codigo || '',
        es_principal: almacen.es_principal ?? false,
        activo: almacen.activo ?? true
      })
    } else {
      setFormData({
        branch_id: user?.active_acceso?.branch_id || '',
        nombre: '',
        direccion: '',
        codigo: '',
        es_principal: false,
        activo: true
      })
    }
  }, [almacen, isOpen, user])

  const sucursalOptions = useMemo(
    () => sucursales.map(s => ({
      value: s.id,
      label: s.sucursal_nombre,
      sublabel: s.razon_social
    })),
    [sucursales]
  )

  if (!isOpen) return null

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleBranchChange = (value) => {
    setBranchError('')
    setFormData(prev => ({ ...prev, branch_id: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!formData.branch_id) {
      setBranchError('Requerido')
      toast.error('Seleccione una sucursal')
      return
    }
    onSave(formData)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={almacen ? 'Editar Almacén' : 'Nuevo Almacén'}
      confirmButtonId="almacen-form"
      maxWidth="max-w-lg"
      variant={variant}
    >
      <form id="almacen-form" onSubmit={handleSubmit} className="space-y-4">

        <div>
          <SearchableSelect
            label="Sucursal *"
            options={sucursalOptions}
            value={formData.branch_id}
            onChange={handleBranchChange}
            placeholder="Seleccione una sucursal..."
            allowEmpty={false}
            error={branchError}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nombre del Almacén *</label>
          <input required type="text" name="nombre" value={formData.nombre} onChange={handleChange} className="input-field" placeholder="Almacén Principal" />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Código</label>
          <input type="text" name="codigo" value={formData.codigo} onChange={handleChange} className="input-field" placeholder="ALM01" />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Dirección</label>
          <input type="text" name="direccion" value={formData.direccion} onChange={handleChange} className="input-field" placeholder="Av. Los Almacenes 123" />
        </div>

        <div className="flex items-center gap-4 mt-2 pt-2">
          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" name="es_principal" checked={formData.es_principal} onChange={handleChange} className="sr-only peer" />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-blue-600"></div>
            <span className="ml-3 text-sm font-medium text-slate-700 dark:text-slate-300">Es Principal</span>
          </label>

          <label className="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" name="activo" checked={formData.activo} onChange={handleChange} className="sr-only peer" />
            <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-blue-600"></div>
            <span className="ml-3 text-sm font-medium text-slate-700 dark:text-slate-300">Activo</span>
          </label>
        </div>

      </form>
    </Modal>
  )
}
