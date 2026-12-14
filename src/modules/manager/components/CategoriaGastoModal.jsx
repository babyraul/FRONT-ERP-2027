import { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { cajaChicaController } from '../../cajaChica/controllers/cajaChicaController.js'
import { toast } from '../../../utils/toast.js'

export default function CategoriaGastoModal({ isOpen, onClose, categoriaEdit = null, onSuccess }) {
  const isEditing = Boolean(categoriaEdit)
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [requiereSustento, setRequiereSustento] = useState(false)
  const [orden, setOrden] = useState('0')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    if (categoriaEdit) {
      setNombre(categoriaEdit.nombre || '')
      setDescripcion(categoriaEdit.descripcion || '')
      setRequiereSustento(Boolean(categoriaEdit.requiere_sustento))
      setOrden(String(categoriaEdit.orden ?? 0))
    } else {
      setNombre('')
      setDescripcion('')
      setRequiereSustento(false)
      setOrden('0')
    }
  }, [isOpen, categoriaEdit])

  const handleConfirm = async () => {
    if (!nombre.trim()) {
      toast.error('Nombre requerido', 'Ingrese el nombre de la categoría operativa.')
      return
    }
    const payload = {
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
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="md"
      title={isEditing ? 'Editar Categoría de Gasto' : 'Nueva Categoría de Gasto'}
      confirmText={isEditing ? 'Guardar Cambios' : 'Crear Categoría'}
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nombre *</label>
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Movilidad, Limpieza, Flete..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Descripción (opcional)</label>
          <input
            type="text"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Uso operativo de esta categoría..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Orden</label>
            <input
              type="number"
              value={orden}
              onChange={(e) => setOrden(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
          </div>
          <label className="flex items-center gap-2 pt-4 cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={requiereSustento}
              onChange={(e) => setRequiereSustento(e.target.checked)}
              className="rounded border-slate-300 text-[#01a59c] focus:ring-[#01a59c]"
            />
            Exige comprobante o adjunto
          </label>
        </div>
      </div>
    </Modal>
  )
}
