import { useEffect, useState } from 'react'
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

  useEffect(() => {
    if (isOpen) {
      setMotivo(String(documento?.motivo_anulacion || 'ANULACIÓN DE LA OPERACIÓN').toUpperCase())
      setError('')
    }
  }, [isOpen, documento])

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
  }

  const serieCorrelativo = documento
    ? `${documento.serie || ''}-${String(Number(documento.correlativo || 0))}`
    : ''
  const clienteNombre = documento?.cliente_nombre || 'CLIENTES VARIOS'
  const importeTotal = Number(documento?.total || documento?.total_venta || 0).toFixed(2)
  const moneda = documento?.moneda || 'PEN'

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

        <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div>
            <span className="block text-[10px] font-bold uppercase text-slate-400">Cliente</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 truncate block">{clienteNombre}</span>
          </div>
          <div className="sm:text-right">
            <span className="block text-[10px] font-bold uppercase text-slate-400">Importe</span>
            <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">{moneda} {importeTotal}</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            Motivo de Baja *
          </label>
          <textarea
            rows={3}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value.toUpperCase())}
            placeholder="ANULACIÓN DE LA OPERACIÓN"
            disabled={isLoading}
            className="w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/60 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm uppercase focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20"
          />
          {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="danger"
            loading={isLoading}
            disabled={isLoading || motivo.trim().length < 4}
          >
            Confirmar Baja SUNAT
          </Button>
        </div>
      </form>
    </Modal>
  )
}
