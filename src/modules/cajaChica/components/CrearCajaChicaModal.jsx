import { useState, useEffect } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import { cajaChicaController } from '../controllers/cajaChicaController.js'
import { usuarioController } from '../../manager/controllers/usuario.js'
import { toast } from '../../../utils/toast.js'

export default function CrearCajaChicaModal({ isOpen, onClose, cajaEdit = null, onSuccess }) {
  const isEditing = Boolean(cajaEdit)
  const [usuarios, setUsuarios] = useState([])
  const [nombre, setNombre] = useState('')
  const [usuarioResponsableId, setUsuarioResponsableId] = useState('')
  const [montoFondoFijo, setMontoFondoFijo] = useState('')
  const [montoInicial, setMontoInicial] = useState('')
  const [motivo, setMotivo] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    usuarioController.getAll().then((res) => {
      if (res.success) setUsuarios(res.data || [])
    })
    if (cajaEdit) {
      setNombre(cajaEdit.nombre || '')
      setUsuarioResponsableId(cajaEdit.usuario_responsable_id || cajaEdit.usuario_id || '')
      setMontoFondoFijo(String(cajaEdit.monto_fondo_fijo ?? ''))
      setMontoInicial('')
      setMotivo('')
    } else {
      setNombre('')
      setUsuarioResponsableId('')
      setMontoFondoFijo('')
      setMontoInicial('')
      setMotivo('')
    }
  }, [isOpen, cajaEdit])

  const handleConfirm = async () => {
    if (!nombre.trim()) {
      toast.error('Nombre requerido', 'Ingrese el nombre de la caja chica.')
      return
    }
    const fondoNum = Number(montoFondoFijo || 0)
    if (!Number.isFinite(fondoNum) || fondoNum <= 0) {
      toast.error('Fondo fijo inválido', 'El monto de fondo fijo debe ser mayor a 0.')
      return
    }

    setIsSubmitting(true)
    const res = isEditing
      ? await cajaChicaController.ajustarFondoFijo(cajaEdit.id, {
          nombre: nombre.trim(),
          usuario_responsable_id: usuarioResponsableId || undefined,
          monto_fondo_fijo: fondoNum,
          motivo: motivo.trim() || 'Ajuste administrativo de fondo fijo'
        })
      : await cajaChicaController.crearCaja({
          nombre: nombre.trim(),
          usuario_responsable_id: usuarioResponsableId || undefined,
          monto_fondo_fijo: fondoNum,
          monto_inicial: montoInicial ? Number(montoInicial) : fondoNum
        })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(isEditing ? 'Fondo fijo actualizado' : 'Caja chica creada', 'Operación completada.')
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
      title={isEditing ? 'Ajustar Fondo Fijo' : 'Nueva Caja Chica'}
      confirmText={isEditing ? 'Guardar Cambios' : 'Crear Caja Chica'}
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
            placeholder="Ej. Caja Chica Tienda Principal"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Responsable</label>
          <select
            value={usuarioResponsableId}
            onChange={(e) => setUsuarioResponsableId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="">-- Usuario actual / Sin asignar --</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre} ({u.usuario})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Fondo Fijo (S/) *</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={montoFondoFijo}
              onChange={(e) => setMontoFondoFijo(e.target.value)}
              placeholder="500.00"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold"
            />
          </div>
          {!isEditing && (
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Saldo Inicial (S/)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoInicial}
                onChange={(e) => setMontoInicial(e.target.value)}
                placeholder="Igual al fondo fijo"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
          )}
        </div>

        {isEditing && (
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Motivo del ajuste</label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Incremento de fondo por temporada..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        )}
      </div>
    </Modal>
  )
}
