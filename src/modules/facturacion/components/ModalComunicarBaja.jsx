import { useState } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import Button from '../../../components/ui/Button.jsx'

export default function ModalComunicarBaja({
  isOpen,
  onClose,
  documento = null,
  onConfirm,
  isLoading = false
}) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState('')

  const handleClose = () => {
    if (isLoading) return
    setMotivo('')
    setError('')
    onClose()
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = motivo.trim()
    if (trimmed.length < 4) {
      setError('Ingrese un motivo de al menos 4 caracteres.')
      return
    }
    setError('')
    await onConfirm(trimmed)
    setMotivo('')
  }

  const serieCorrelativo = documento
    ? `${documento.serie || ''}-${String(Number(documento.correlativo || 0))}`
    : ''

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Comunicación de Baja SUNAT"
      variant="modal"
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-800/60 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
          Esta acción comunicará la baja del comprobante <strong>{serieCorrelativo}</strong> al OSE/SUNAT (plazo legal máximo: 3 días desde emisión) y anulará el documento comercialmente.
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            Motivo de Baja *
          </label>
          <input
            type="text"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej: Error en datos del cliente o descripción"
            disabled={isLoading}
            className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20"
          />
          {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button type="submit" variant="danger" loading={isLoading}>
            Comunicar Baja
          </Button>
        </div>
      </form>
    </Modal>
  )
}
