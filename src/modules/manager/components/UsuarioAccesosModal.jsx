import { useEffect, useState, useCallback } from 'react'
import { XMarkIcon, PlusIcon, TrashIcon, PencilSquareIcon, ArrowPathIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import ModalConfirmacion from '../../../components/ui/ModalConfirmacion.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { toast } from '../../../utils/toast.js'
import { usuarioController } from '../controllers/usuario.js'
import { empresaController } from '../controllers/empresa.js'
import { sucursalController } from '../controllers/sucursal.js'
import { rolController } from '../controllers/rol.js'

export default function UsuarioAccesosModal({ isOpen, onClose, user, variant = 'modal' }) {
  const [accesos, setAccesos] = useState([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingAcceso, setEditingAcceso] = useState(null)
  const [confirmRemoveId, setConfirmRemoveId] = useState(null)
  const [removingAcceso, setRemovingAcceso] = useState(false)

  // Catalogs
  const [empresas, setEmpresas] = useState([])
  const [sucursales, setSucursales] = useState([])
  const [roles, setRoles] = useState([])

  // Form State
  const [formData, setFormData] = useState({
    empresa_id: '',
    branch_id: '',
    rol_id: '',
    es_predeterminado: false,
    activo: true
  })

  const loadAccesos = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const res = await usuarioController.getAccesos(user.id)
    if (res.success) {
      setAccesos(res.data)
    }
    setLoading(false)
  }, [user])

  const loadCatalogs = async () => {
    const [resEmpresas, resSucursales, resRoles] = await Promise.all([
      empresaController.getAll(),
      sucursalController.getAll(),
      rolController.getAll()
    ])
    if (resEmpresas.success) setEmpresas(resEmpresas.data)
    if (resSucursales.success) setSucursales(resSucursales.data)
    if (resRoles.success) setRoles(resRoles.data)
  }

  const resetForm = useCallback(() => {
    setEditingAcceso(null)
    setFormData({ empresa_id: '', branch_id: '', rol_id: '', es_predeterminado: false, activo: true })
  }, [])

  useEffect(() => {
    if (isOpen && user) {
      loadAccesos()
      loadCatalogs()
      setShowForm(false)
      resetForm()
    }
  }, [isOpen, user, loadAccesos, resetForm])

  if (!isOpen || !user) return null

  const sortedAccesos = [...accesos].sort((a, b) => Number(b.activo !== false) - Number(a.activo !== false))

  // Derived filtered branches based on selected company
  const availableBranches = sucursales.filter(s => String(s.empresa_id) === String(formData.empresa_id))

  const handleEdit = (acceso) => {
    setEditingAcceso(acceso)
    setFormData({
      empresa_id: acceso.empresa_id,
      branch_id: acceso.branch_id,
      rol_id: acceso.rol_id,
      es_predeterminado: Boolean(acceso.es_predeterminado),
      activo: acceso.activo ?? true
    })
    setShowForm(true)
  }

  const handleCancelEdit = () => {
    resetForm()
    setShowForm(false)
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'empresa_id' ? { branch_id: '' } : {}) // reset branch if company changes
    }))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!formData.empresa_id || !formData.branch_id || !formData.rol_id) {
      return toast.warning('Advertencia', 'Debes seleccionar Empresa, Sucursal y Rol.')
    }

    if (editingAcceso) {
      const res = await usuarioController.updateAcceso(user.id, editingAcceso.id, {
        branch_id: formData.branch_id,
        rol_id: formData.rol_id,
        es_predeterminado: formData.es_predeterminado
      })
      if (res.success) {
        toast.success('Actualizado', 'Acceso actualizado correctamente.')
        resetForm()
        setShowForm(false)
        loadAccesos()
      } else {
        toast.error('Error', res.message)
      }
      return
    }

    const res = await usuarioController.addAcceso(user.id, formData)
    if (res.success) {
      toast.success('Guardado', 'Acceso agregado correctamente.')
      setShowForm(false)
      resetForm()
      loadAccesos()
    } else {
      toast.error('Error', res.message)
    }
  }

  const handleReactivate = async (acceso) => {
    const res = await usuarioController.updateAcceso(user.id, acceso.id, { activo: true })
    if (res.success) {
      toast.success('Reactivado', 'El acceso ha sido reactivado correctamente.')
      if (editingAcceso?.id === acceso.id) {
        setEditingAcceso(prev => (prev ? { ...prev, activo: true } : null))
        setFormData(prev => ({ ...prev, activo: true }))
      }
      loadAccesos()
    } else {
      toast.error('Error', res.message)
    }
  }

  const handleToggleDefault = async (acceso) => {
    const res = await usuarioController.updateAcceso(user.id, acceso.id, { es_predeterminado: true })
    if (res.success) {
      toast.success('Actualizado', 'Se cambió la sucursal predeterminada.')
      loadAccesos()
    } else {
      toast.error('Error', res.message)
    }
  }

  const handleRemove = (accesoId) => {
    setConfirmRemoveId(accesoId)
  }

  const confirmarRemove = async () => {
    if (!confirmRemoveId || removingAcceso) return
    setRemovingAcceso(true)
    const res = await usuarioController.deleteAcceso(user.id, confirmRemoveId)
    setRemovingAcceso(false)
    if (res.success) {
      toast.success('Eliminado', 'El acceso ha sido revocado.')
      if (confirmRemoveId === editingAcceso?.id) {
        resetForm()
      }
      setConfirmRemoveId(null)
      loadAccesos()
    } else {
      toast.error('Error', res.message)
    }
  }

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Gestionar Accesos"
      subtitle={`Usuario: ${user.nombre} (${user.usuario})`}
      maxWidth="max-w-4xl"
      showFooter={false}
      noPadding={true}
      variant={variant}
    >
      <div className="flex-1 overflow-hidden flex flex-col sm:flex-row">

        {/* List of accesses */}
        <div className={`flex-1 p-6 overflow-y-auto border-r border-slate-200 dark:border-slate-800 ${showForm ? 'hidden sm:block' : 'block'}`}>
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-medium text-slate-800 dark:text-white">Accesos Actuales</h3>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary py-1.5 text-xs sm:hidden"
            >
              <PlusIcon className="h-4 w-4" /> Nuevo
            </button>
          </div>

          {loading ? (
            <div className="text-center py-10 text-slate-500">Cargando...</div>
          ) : sortedAccesos.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
              <p className="text-slate-500 text-sm">Este usuario no tiene accesos asignados.</p>
              <p className="text-slate-400 text-xs mt-1">No podrá entrar a ninguna sucursal.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedAccesos.map(acc => {
                const isEditing = editingAcceso?.id === acc.id
                const isInactive = acc.activo === false
                return (
                <div
                  key={acc.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    isEditing
                      ? 'border-amber-400 ring-2 ring-amber-400/20 bg-amber-50/50 dark:bg-amber-900/10 dark:border-amber-700'
                      : isInactive
                        ? 'border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/40 opacity-75'
                        : acc.es_predeterminado
                          ? 'border-blue-300 bg-blue-50 dark:bg-blue-900/10 dark:border-blue-800'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">{acc.sucursal_nombre}</span>
                        {acc.es_predeterminado && !isInactive && (
                          <span className="badge-blue text-[10px] px-1.5">Default</span>
                        )}
                        {isInactive && (
                          <span className="bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">Inactivo</span>
                        )}
                        {isEditing && (
                          <span className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">Editando</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                        <p>Empresa: <span className="font-medium">{acc.empresa_nombre}</span></p>
                        <p>Rol Base: <span className="font-medium">{acc.rol_nombre}</span></p>
                        <p>sucursal: <span className="font-medium">{acc.direccion}</span></p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleEdit(acc)} className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded transition-colors" title="Editar acceso">
                          <PencilSquareIcon className="h-4 w-4" />
                        </button>
                        {isInactive ? (
                          <button onClick={() => handleReactivate(acc)} className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded transition-colors" title="Reactivar acceso">
                            <ArrowPathIcon className="h-4 w-4" />
                          </button>
                        ) : (
                          <button onClick={() => handleRemove(acc.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors" title="Inactivar acceso">
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      {!isInactive && !acc.es_predeterminado && (
                        <button onClick={() => handleToggleDefault(acc)} className="text-xs text-blue-600 hover:underline">
                          Hacer Default
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Form to add or edit access */}
        <div className={`w-full sm:w-80 bg-slate-50 dark:bg-slate-800/30 p-6 overflow-y-auto flex-shrink-0 ${!showForm ? 'hidden sm:block' : 'block'}`}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h3 className="font-medium text-slate-800 dark:text-white">
                {editingAcceso ? 'Editar Acceso' : 'Asignar Nuevo Acceso'}
              </h3>
              {editingAcceso && (
                <span className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  Edición
                </span>
              )}
            </div>
            {showForm && (
              <button onClick={handleCancelEdit} className="text-slate-400 sm:hidden">
                <XMarkIcon className="h-5 w-5" />
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <SearchableSelect
                label="Empresa *"
                options={empresas.map(e => ({ value: e.id, label: e.razon_social }))}
                value={formData.empresa_id}
                onChange={(val) => handleChange({ target: { name: 'empresa_id', value: val, type: 'text' } })}
                placeholder="Seleccionar..."
                allowEmpty={false}
                disabled={Boolean(editingAcceso)}
              />
            </div>

            <div>
              <SearchableSelect
                label="Sucursal *"
                options={availableBranches.map(s => ({ value: s.id, label: s.sucursal_nombre }))}
                value={formData.branch_id}
                onChange={(val) => handleChange({ target: { name: 'branch_id', value: val, type: 'text' } })}
                placeholder="Seleccionar..."
                allowEmpty={false}
                disabled={!formData.empresa_id}
              />
            </div>

            <div>
              <SearchableSelect
                label="Rol *"
                options={roles.map(r => ({ value: r.id, label: r.nombre }))}
                value={formData.rol_id}
                onChange={(val) => handleChange({ target: { name: 'rol_id', value: val, type: 'text' } })}
                placeholder="Seleccionar..."
                allowEmpty={false}
              />
            </div>

            <div className="flex items-center pt-2">
              <input
                type="checkbox"
                id="es_predeterminado"
                name="es_predeterminado"
                checked={formData.es_predeterminado}
                onChange={handleChange}
                disabled={Boolean(editingAcceso && editingAcceso.activo === false)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
              />
              <label htmlFor="es_predeterminado" className="ml-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Convertir en predeterminado
              </label>
            </div>

            <div className="flex gap-2 mt-4">
              {editingAcceso && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="btn-secondary flex-1"
                >
                  Cancelar
                </button>
              )}
              <button type="submit" className="btn-primary flex-1">
                {editingAcceso ? 'Guardar Cambios' : 'Asignar Acceso'}
              </button>
            </div>
          </form>
        </div>

      </div>
    </Modal>

    <ModalConfirmacion
      isOpen={Boolean(confirmRemoveId)}
      onClose={() => !removingAcceso && setConfirmRemoveId(null)}
      onConfirm={confirmarRemove}
      isLoading={removingAcceso}
      variant="danger"
      title="Revocar acceso"
      confirmText="Quitar acceso"
      message="¿Quitar este acceso al usuario?"
    />
    </>
  )
}
