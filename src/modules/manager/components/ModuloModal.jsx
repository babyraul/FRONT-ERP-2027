import { useEffect, useState } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'

export default function ModuloModal({ isOpen, onClose, onSave, modulo, modulosList = [], variant = 'modal' }) {
  const [formData, setFormData] = useState({
    codigo: '',
    nombre: '',
    descripcion: '',
    padre_id: '',
    ruta: '',
    tipo: 'MODULO',
    orden: 0,
    icon: '',
    activo: true
  })

  useEffect(() => {
    if (modulo) {
      setFormData({
        codigo: modulo.codigo || '',
        nombre: modulo.nombre || '',
        descripcion: modulo.descripcion || '',
        padre_id: modulo.padre_id || '',
        ruta: modulo.ruta || '',
        tipo: modulo.tipo || 'MODULO',
        orden: modulo.orden || 0,
        icon: modulo.icon || '',
        activo: modulo.activo ?? true
      })
    } else {
      setFormData({
        codigo: '', nombre: '', descripcion: '', padre_id: '', ruta: '', tipo: 'MODULO', orden: 0, icon: '', activo: true 
      })
    }
  }, [modulo, isOpen])

  if (!isOpen) return null

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => {
      let newValue = type === 'checkbox' ? checked : (type === 'number' ? Number(value) : value)
      
      if (typeof newValue === 'string' && (name === 'codigo' || name === 'nombre')) {
        newValue = newValue.toUpperCase()
      }

      const newData = { ...prev, [name]: newValue }

      // Regla: Si tiene padre, debe ser MENU. Si no tiene, debe ser MODULO.
      if (name === 'padre_id') {
        if (newValue !== '') {
          newData.tipo = 'MENU'
        } else {
          newData.tipo = 'MODULO'
        }
      }

      // Regla: Si cambia manualmente el tipo a MODULO, no puede tener padre
      if (name === 'tipo') {
        if (newValue === 'MODULO') {
          newData.padre_id = ''
        }
      }

      return newData
    })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    // Transform empty string to null for padre_id
    const payload = { 
      ...formData, 
      padre_id: formData.padre_id || null,
      codigo: formData.codigo.toUpperCase(),
      nombre: formData.nombre.toUpperCase()
    }
    onSave(payload)
  }

  // Prevent selecting itself or its children as parent
  // Only modulos of type MODULO can be parents
  // Sort by creation date (newest first)
  const availableParents = modulosList
    .filter(m => m.id !== modulo?.id && m.tipo === 'MODULO')
    .sort((a, b) => {
      if (a.created_at && b.created_at) {
        return new Date(b.created_at) - new Date(a.created_at)
      }
      return 0
    })

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modulo ? 'Editar Módulo' : 'Nuevo Módulo'}
      confirmButtonId="modulo-form"
      maxWidth="max-w-lg"
      variant={variant}
    >
      <form id="modulo-form" onSubmit={handleSubmit} className="space-y-4">
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Código Único *</label>
            <input required type="text" name="codigo" value={formData.codigo} onChange={handleChange} className="input-field uppercase" placeholder="EJ: VENTAS, COMPRAS" disabled={!!modulo} />
            {modulo && <p className="text-xs text-slate-500 mt-1">El código no puede modificarse.</p>}
          </div>
          
          <div>
            <SearchableSelect
              label="Tipo *"
              options={[
                { value: 'MODULO', label: 'MODULO RAÍZ / SECCIÓN' },
                { value: 'MENU', label: 'MENÚ / ACCESO' }
              ]}
              value={formData.tipo}
              onChange={(val) => handleChange({ target: { name: 'tipo', value: val, type: 'text' } })}
              allowEmpty={false}
              disabled={!!formData.padre_id}
            />
            {!!formData.padre_id && <p className="text-xs text-slate-500 mt-1">Hijos deben ser de tipo Menú.</p>}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre del Módulo *</label>
          <input required type="text" name="nombre" value={formData.nombre} onChange={handleChange} className="input-field" placeholder="Ej: Gestión de Ventas" />
        </div>
        
        <div>
          <SearchableSelect
            label="Módulo Padre"
            options={availableParents.map(m => ({ value: m.id, label: m.nombre, sublabel: m.codigo }))}
            value={formData.padre_id || ''}
            onChange={(val) => handleChange({ target: { name: 'padre_id', value: val, type: 'text' } })}
            placeholder="-- Sin Módulo Padre (Raíz) --"
            allowEmpty={true}
            emptyOptionLabel="-- Sin Módulo Padre (Raíz) --"
          />
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Ruta (Navegación)</label>
            <input type="text" name="ruta" value={formData.ruta} onChange={handleChange} className="input-field" placeholder="Ej: /ventas/pedidos" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Ícono (FontAwesome)</label>
            <input type="text" name="icon" value={formData.icon} onChange={handleChange} className="input-field" placeholder="Ej: fas fa-home" />
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Orden *</label>
          <input required type="number" name="orden" value={formData.orden} onChange={handleChange} className="input-field" min="0" />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Descripción</label>
          <textarea name="descripcion" value={formData.descripcion} onChange={handleChange} className="input-field" placeholder="Descripción breve del módulo..." rows="2"></textarea>
        </div>

        <div className="flex items-center mt-2">
          <input type="checkbox" id="activo_mod" name="activo" checked={formData.activo} onChange={handleChange} className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
          <label htmlFor="activo_mod" className="ml-2 block text-sm text-slate-700 dark:text-slate-300">Módulo Activo</label>
        </div>

      </form>
    </Modal>
  )
}
