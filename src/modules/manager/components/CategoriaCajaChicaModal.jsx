import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { cajaChicaController } from '../../cajaChica/controllers/cajaChicaController.js'
import { empresaController } from '../controllers/empresa.js'
import { useAuthStore } from '../../../store/useAuthStore.js'
import { toast } from '../../../utils/toast.js'

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 transition-all'

export default function CategoriaCajaChicaModal({
  isOpen,
  onClose,
  categoriaEdit = null,
  onSuccess,
  variant = 'modal'
}) {
  const isEditing = Boolean(categoriaEdit)
  const { user } = useAuthStore()
  const esSuperAdmin = Boolean(user?.es_super_admin)
  const activeEmpresaId = user?.active_acceso?.empresa_id || ''

  const [empresas, setEmpresas] = useState([])
  const [empresaId, setEmpresaId] = useState('')
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [requiereSustento, setRequiereSustento] = useState(false)
  const [orden, setOrden] = useState('0')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    if (esSuperAdmin && !activeEmpresaId && !categoriaEdit) {
      empresaController.getAll().then((res) => {
        if (res.success) {
          const list = res.data || []
          setEmpresas(list)
          if (list.length > 0) {
            setEmpresaId((prev) => prev || list[0].id)
          }
        }
      })
    }
    if (categoriaEdit) {
      setEmpresaId(categoriaEdit.empresa_id || activeEmpresaId || '')
      setNombre(categoriaEdit.nombre || '')
      setDescripcion(categoriaEdit.descripcion || '')
      setRequiereSustento(Boolean(categoriaEdit.requiere_sustento))
      setOrden(String(categoriaEdit.orden ?? 0))
    } else {
      setEmpresaId(activeEmpresaId || '')
      setNombre('')
      setDescripcion('')
      setRequiereSustento(false)
      setOrden('0')
    }
  }, [isOpen, categoriaEdit, esSuperAdmin, activeEmpresaId])

  const empresaOptions = useMemo(
    () =>
      empresas.map((e) => ({
        value: e.id,
        label: e.razon_social || e.nombre_comercial || e.ruc,
        sublabel: e.ruc || ''
      })),
    [empresas]
  )

  const necesitaSelectorEmpresa = esSuperAdmin && !activeEmpresaId && !isEditing

  const handleConfirm = async () => {
    if (necesitaSelectorEmpresa && !empresaId) {
      toast.error('Empresa requerida', 'Seleccione la empresa para la nueva categoría.')
      return
    }
    if (!nombre.trim()) {
      toast.error('Nombre requerido', 'Ingrese el nombre de la categoría operativa.')
      return
    }
    const payload = {
      ...(necesitaSelectorEmpresa ? { empresa_id: empresaId } : {}),
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      requiere_sustento: requiereSustento,
      orden: Number(orden || 0)
    }

    setIsSubmitting(true)
    const res = isEditing
      ? await cajaChicaController.actualizarCategoria(categoriaEdit.id, payload)
      : await cajaChicaController.crearCategoria(payload)
    setIsSubmitting(false)

    if (res.success) {
      toast.success(isEditing ? 'Categoría actualizada' : 'Categoría creada', 'Catálogo guardado correctamente.')
      onSuccess?.(res.data)
      onClose()
    } else {
      toast.error('Error', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      size="md"
      title={isEditing ? 'Editar Categoría de Gasto' : 'Nueva Categoría de Gasto'}
      subtitle="Clasificación operativa de gastos menores en Caja Chica"
      confirmText={isEditing ? 'Guardar Cambios' : 'Crear Categoría'}
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-4 text-sm">
        {necesitaSelectorEmpresa && (
          <SearchableSelect
            label="Empresa *"
            options={empresaOptions}
            value={empresaId}
            onChange={(v) => setEmpresaId(v || '')}
            placeholder="Seleccionar empresa..."
            allowEmpty={false}
          />
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Nombre *</label>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Movilidad, Limpieza, Flete..."
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            Descripción (opcional)
          </label>
          <input
            type="text"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Uso operativo de esta categoría..."
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Orden</label>
            <input
              type="number"
              value={orden}
              onChange={(e) => setOrden(e.target.value)}
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>
          <label className="flex items-center gap-2.5 sm:pt-6 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={requiereSustento}
              onChange={(e) => setRequiereSustento(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#01a59c] focus:ring-[#01a59c]"
            />
            Exige comprobante o adjunto
          </label>
        </div>
      </div>
    </Modal>
  )
}
