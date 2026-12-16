import { useEffect, useMemo, useState } from 'react'
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/20/solid'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { useAuthStore } from '../../../store/useAuthStore'
import { toast } from '../../../utils/toast.js'
import { empresaController } from '../controllers/empresa.js'
import { sucursalController } from '../controllers/sucursal.js'
import { rolController } from '../controllers/rol.js'

export default function UsuarioModal({ isOpen, onClose, onSave, usuario, variant = 'modal' }) {
  const { user } = useAuthStore()
  const userEmpresaId = user?.active_acceso?.empresa_id || user?.empresa_id || ''
  const userBranchId = user?.active_acceso?.branch_id || user?.branch_id || ''
  const [formData, setFormData] = useState({
    nombre: '',
    usuario: '',
    password: '',
    activo: true,
    es_super_admin: false,
    telefono: '',
    empresa_id: '',
    branch_id: '',
    rol_id: ''
  })

  const [empresas, setEmpresas] = useState([])
  const [sucursales, setSucursales] = useState([])
  const [roles, setRoles] = useState([])

  useEffect(() => {
    if (isOpen && !usuario) {
      // Fetch empresas for all (if not super admin, we just get their own empresa from the backend via the same endpoint)
      Promise.all([
        empresaController.getAll(),
        sucursalController.getAll(),
        rolController.getAll()
      ]).then(([resEmp, resSuc, resRol]) => {
        if (resEmp.success) {
          setEmpresas(resEmp.data)
          // Fallback en caso el state no tenga active_acceso, seteamos la primera empresa devuelta
          if (!user?.es_super_admin && resEmp.data.length > 0) {
            setFormData(prev => ({ ...prev, empresa_id: prev.empresa_id || resEmp.data[0].id }))
          }
        }
        if (resSuc.success) {
          setSucursales(resSuc.data)
          setFormData(prev => {
            if (prev.branch_id) return prev
            const empId = prev.empresa_id || (!user?.es_super_admin && resEmp.success && resEmp.data[0]?.id) || ''
            const matching = resSuc.data.filter(s => String(s.empresa_id) === String(empId))
            if (matching.length === 1) {
              return { ...prev, branch_id: matching[0].id }
            }
            return prev
          })
        }
        if (resRol.success) setRoles(resRol.data)
      })
    }
  }, [isOpen, usuario, user])

  useEffect(() => {
    if (usuario) {
      setFormData({
        nombre: usuario.nombre || '',
        usuario: usuario.usuario || '',
        password: '', // blank so we don't display the hash
        activo: usuario.activo ?? true,
        es_super_admin: usuario.es_super_admin ?? false,
        telefono: usuario.telefono || ''
      })
    } else {
      setFormData({
        nombre: '',
        usuario: '',
        password: '',
        activo: true,
        es_super_admin: false,
        telefono: '',
        empresa_id: userEmpresaId,
        branch_id: userBranchId,
        rol_id: ''
      })
    }
  }, [usuario, isOpen, userEmpresaId, userBranchId])

  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    setConfirmPassword('')
    setShowPassword(false)
  }, [usuario, isOpen])

  const passwordMismatch = !!(formData.password || confirmPassword) && formData.password !== confirmPassword

  const availableBranches = useMemo(
    () => sucursales.filter(s => String(s.empresa_id) === String(formData.empresa_id)),
    [sucursales, formData.empresa_id]
  )

  const empresaOptions = useMemo(() => {
    const opts = empresas.map(e => ({ value: e.id, label: e.razon_social }))
    if (userEmpresaId && !opts.some(o => String(o.value) === String(userEmpresaId))) {
      opts.unshift({
        value: userEmpresaId,
        label: user?.active_acceso?.empresa_nombre || user?.empresa_nombre || 'Empresa activa'
      })
    }
    return opts
  }, [empresas, userEmpresaId, user])

  const branchOptions = useMemo(() => {
    const opts = availableBranches.map(s => ({ value: s.id, label: s.sucursal_nombre }))
    if (
      userBranchId &&
      String(formData.empresa_id) === String(userEmpresaId) &&
      !opts.some(o => String(o.value) === String(userBranchId))
    ) {
      opts.unshift({
        value: userBranchId,
        label: user?.active_acceso?.sucursal_nombre || 'Sucursal activa'
      })
    }
    return opts
  }, [availableBranches, userBranchId, userEmpresaId, formData.empresa_id, user])

  if (!isOpen) return null

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'empresa_id' ? { branch_id: '' } : {})
    }))
  }

  const handleSelectChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value,
      ...(name === 'empresa_id' ? { branch_id: '' } : {})
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!usuario) {
      const faltantes = []
      if (!formData.empresa_id) faltantes.push('Empresa')
      if (!formData.branch_id) faltantes.push('Sucursal')
      if (!formData.rol_id) faltantes.push('Rol')
      if (faltantes.length > 0) {
        toast.warning('Campos requeridos', `Falta seleccionar: ${faltantes.join(', ')}.`)
        return
      }
    }
    if (passwordMismatch) {
      toast.error('Error de validación', 'Las contraseñas no coinciden.')
      return
    }
    // Si estamos editando y no se puso password, lo quitamos del payload
    const payload = { ...formData }
    if (usuario && !payload.password) {
      delete payload.password
    }
    onSave(payload)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={usuario ? 'Editar Usuario' : 'Nuevo Usuario'}
      confirmText="Guardar"
      cancelText="Cancelar"
      confirmButtonId="usuario-form"
      maxWidth="max-w-lg"
      variant={variant}
    >
      <form id="usuario-form" onSubmit={handleSubmit} className="space-y-4">

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre Completo *</label>
          <input required type="text" name="nombre" value={formData.nombre} onChange={handleChange} className="input-field" placeholder="Ej: Juan Pérez" />
        </div>

        {!usuario && (
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/50 space-y-4">
            <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">Acceso Inicial</h4>

            <SearchableSelect
              label="Empresa *"
              value={formData.empresa_id}
              onChange={(v) => handleSelectChange('empresa_id', v)}
              options={empresaOptions}
              disabled={!user?.es_super_admin}
              allowEmpty={false}
              placeholder="-- Seleccionar --"
            />

            <div className="grid grid-cols-2 gap-4">
              <SearchableSelect
                label="Sucursal *"
                value={formData.branch_id}
                onChange={(v) => handleSelectChange('branch_id', v)}
                options={branchOptions}
                disabled={!formData.empresa_id}
                allowEmpty={false}
                placeholder="-- Seleccionar --"
              />
              <SearchableSelect
                label="Rol *"
                value={formData.rol_id}
                onChange={(v) => handleSelectChange('rol_id', v)}
                options={roles.map(r => ({ value: r.id, label: r.nombre }))}
                allowEmpty={false}
                placeholder="-- Seleccionar --"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Usuario *</label>
            <input required type="text" name="usuario" value={formData.usuario} onChange={handleChange} className="input-field" placeholder="Ej: jperez" />
            {usuario && <p className="text-xs text-slate-500 mt-1">El identificador no puede cambiarse.</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Teléfono</label>
            <input type="text" name="telefono" value={formData.telefono} onChange={handleChange} className="input-field" placeholder="Opcional" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">{usuario ? 'Nueva Contraseña (Opcional)' : 'Contraseña *'}</label>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} name="password" required={!usuario} value={formData.password} onChange={handleChange} className="input-field pr-10" placeholder="******" autoComplete="new-password" />
              <button type="button" tabIndex={-1} onClick={() => setShowPassword(v => !v)} className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-[#01a59c]" title={showPassword ? 'Ocultar' : 'Mostrar'}>
                {showPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Confirmar Contraseña {usuario ? '' : '*'}</label>
            <div className="relative">
              <input type={showPassword ? 'text' : 'password'} required={!usuario || !!formData.password} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={`input-field pr-10 ${passwordMismatch ? 'border-rose-400 dark:border-rose-500/80' : ''}`} placeholder="******" autoComplete="new-password" />
              <button type="button" tabIndex={-1} onClick={() => setShowPassword(v => !v)} className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-[#01a59c]" title={showPassword ? 'Ocultar' : 'Mostrar'}>
                {showPassword ? <EyeSlashIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
              </button>
            </div>
          </div>
          {(formData.password || confirmPassword) && (
            <p className={`col-span-2 text-xs font-semibold -mt-2 ${passwordMismatch ? 'text-rose-500' : 'text-[#01a59c]'}`}>
              {passwordMismatch ? '✗ Las contraseñas no coinciden' : '✓ Las contraseñas coinciden'}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {user?.es_super_admin && (
            <div className="flex items-center">
              <input type="checkbox" id="super_admin_usr" name="es_super_admin" checked={formData.es_super_admin} onChange={handleChange} className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500" />
              <label htmlFor="super_admin_usr" className="ml-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Es Super Administrador</label>
            </div>
          )}
        </div>

      </form>
    </Modal>
  )
}
