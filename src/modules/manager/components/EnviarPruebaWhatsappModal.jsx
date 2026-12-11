import { useEffect, useMemo, useState } from 'react'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { comunicacionesController } from '../controllers/comunicaciones.js'
import { toast } from '../../../utils/toast.js'

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/60 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-[#01a59c] focus:ring-2 focus:ring-[#01a59c]/20 transition-all'

export default function EnviarPruebaWhatsappModal({
  isOpen,
  onClose,
  onSent,
  configs = [],
  resolveAlcance
}) {
  const [selectedConfigId, setSelectedConfigId] = useState('')
  const [numero, setNumero] = useState('')
  const [texto, setTexto] = useState('Mensaje de prueba desde MiFacturaPerú ERP (Evolution API).')
  const [sending, setSending] = useState(false)

  const activeConfigs = useMemo(() => configs.filter((c) => c.activo), [configs])

  const instanceOptions = useMemo(
    () =>
      activeConfigs.map((c) => {
        const alc = resolveAlcance ? resolveAlcance(c) : null
        return {
          value: c.id,
          label: `${c.instancia}${alc ? ` · ${alc.label}` : ''}`,
          sublabel: c.url
        }
      }),
    [activeConfigs, resolveAlcance]
  )

  useEffect(() => {
    if (isOpen) {
      setSelectedConfigId(activeConfigs[0]?.id || '')
      setNumero('')
      setTexto('Mensaje de prueba desde MiFacturaPerú ERP (Evolution API).')
      setSending(false)
    }
  }, [isOpen, activeConfigs])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (activeConfigs.length === 0 || !selectedConfigId) {
      toast.error('Sin instancia activa', 'Registra o activa al menos una instancia Evolution API antes de enviar.')
      return
    }
    if (!numero.trim() || !texto.trim()) {
      toast.error('Campos requeridos', 'Ingresa el número de WhatsApp y el texto del mensaje.')
      return
    }

    setSending(true)
    const res = await comunicacionesController.enviarTexto({
      numero: numero.trim(),
      texto: texto.trim(),
      config_id: selectedConfigId
    })
    setSending(false)

    if (res.success) {
      if (res.data?.success === false) {
        toast.error('Falló el envío de prueba', res.data?.error || 'Revisa tus credenciales de Evolution API.')
      } else {
        toast.success('Mensaje enviado', 'El mensaje de prueba fue despachado por WhatsApp.')
      }
      onSent?.()
      onClose()
    } else {
      toast.error('Error al enviar prueba', res.message || 'No se pudo enviar el mensaje.')
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Enviar Mensaje de Prueba"
      subtitle="Verifica en vivo la conexión con tu instancia activa de Evolution API"
      confirmButtonId="wa-test-form"
      confirmText="Enviar WhatsApp"
      hideConfirm={activeConfigs.length === 0}
      isProcessing={sending}
      size="md"
      variant="modal"
    >
      <form id="wa-test-form" onSubmit={handleSubmit} className="space-y-4">
        {activeConfigs.length === 0 ? (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <ExclamationTriangleIcon className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">No hay instancias activas configuradas.</p>
              <p className="mt-0.5">Crea o activa una instancia de Evolution API antes de enviar un mensaje de prueba.</p>
            </div>
          </div>
        ) : (
          <SearchableSelect
            label="Instancia Evolution API *"
            options={instanceOptions}
            value={selectedConfigId}
            onChange={setSelectedConfigId}
            allowEmpty={false}
            placeholder="Seleccionar instancia..."
          />
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            Número WhatsApp destino *
          </label>
          <input
            type="text"
            required
            disabled={activeConfigs.length === 0}
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            className={INPUT_CLASS}
            placeholder="987654321 o 51987654321"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Números peruanos de 9 dígitos se normalizan automáticamente con prefijo 51.
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
            Texto del mensaje *
          </label>
          <textarea
            rows={4}
            required
            disabled={activeConfigs.length === 0}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className={`${INPUT_CLASS} resize-y`}
            placeholder="Escribe el mensaje de prueba..."
          />
        </div>
      </form>
    </Modal>
  )
}
