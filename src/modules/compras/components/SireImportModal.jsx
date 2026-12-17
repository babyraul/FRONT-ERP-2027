import { useState, useRef } from 'react'
import { UploadCloud, FileText } from 'lucide-react'
import Modal from '../../../components/ui/Modal.jsx'
import { sireController } from '../controllers/sireController.js'
import { parsearPreviewTxtSire } from '../utils/sireHelpers.js'
import { toast } from '../../../utils/toast.js'

export default function SireImportModal({ isOpen, onClose, periodoMMAAAA, periodoAAAAMM, onSuccess }) {
  const [fileName, setFileName] = useState('')
  const [rawTxt, setRawTxt] = useState('')
  const [preview, setPreview] = useState({ totalLineas: 0, validos: 0, documentos: [] })
  const [isDragging, setIsDragging] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const inputRef = useRef(null)

  const resetState = () => {
    setFileName('')
    setRawTxt('')
    setPreview({ totalLineas: 0, validos: 0, documentos: [] })
    setIsDragging(false)
  }

  const handleClose = () => {
    if (isSubmitting) return
    resetState()
    onClose?.()
  }

  const processFile = async (file) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.txt')) {
      toast.warning('Formato inválido', 'Seleccione un archivo .txt de Propuesta RCE SIRE.')
      return
    }
    const text = await file.text()
    const parsed = parsearPreviewTxtSire(text)
    setFileName(file.name)
    setRawTxt(text)
    setPreview(parsed)
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer?.files?.[0]
    await processFile(file)
  }

  const handleConfirm = async () => {
    if (!periodoAAAAMM) {
      toast.warning('Período inválido', 'Verifique el período tributario (MM/AAAA).')
      return
    }
    if (!rawTxt || preview.validos === 0) {
      toast.warning('Sin comprobantes válidos', 'Cargue un archivo .txt válido antes de importar.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await sireController.importar({
        periodo: periodoAAAAMM,
        txt: rawTxt,
      })
      if (res.success) {
        toast.success(
          'Propuesta SIRE importada',
          `Nuevos: ${res.data?.ingresados ?? 0} · Actualizados: ${res.data?.actualizados ?? 0}`
        )
        resetState()
        onClose?.()
        onSuccess?.()
      } else {
        toast.error('Error al importar', res.message)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      variant="modal"
      size="lg"
      title="Importar Propuesta RCE SIRE (.txt)"
      subtitle={`Período ${periodoMMAAAA || ''}`}
      onConfirm={handleConfirm}
      confirmText="Importar Comprobantes"
      isProcessing={isSubmitting}
    >
      <div className="space-y-4">
        <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <p className="font-bold text-slate-800 dark:text-slate-100">¿Cómo obtener el archivo?</p>
          <p>
            En SUNAT SOL → <strong>SIRE → Registro de Compras → Propuesta del RCE → Exportar TXT</strong>. Descomprima el ZIP y cargue el archivo <code>.txt</code> aquí.
          </p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer border-2 border-dashed rounded-2xl p-6 text-center transition-colors ${
            isDragging
              ? 'border-[#01a59c] bg-teal-50/40 dark:bg-teal-950/20'
              : 'border-slate-300 dark:border-slate-600 hover:border-[#01a59c]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={(e) => processFile(e.target.files?.[0])}
          />
          <UploadCloud className="w-8 h-8 mx-auto text-[#01a59c] mb-2" />
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Arrastra tu archivo .txt aquí o haz clic para seleccionarlo
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Delimitado por | (Propuesta RCE oficial de SUNAT)
          </p>
        </div>

        {fileName && (
          <div className="p-3 rounded-xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 truncate">
              <FileText className="w-4 h-4 text-[#01a59c] shrink-0" />
              <span className="truncate">{fileName}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-slate-600 dark:text-slate-300">
                Filas leídas: <strong>{preview.totalLineas}</strong>
              </span>
              <span className="text-teal-700 dark:text-teal-300">
                Válidos: <strong>{preview.validos}</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
