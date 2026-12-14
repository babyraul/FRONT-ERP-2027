import { useState, useEffect, useMemo } from 'react'
import Modal from '../../../components/ui/Modal.jsx'
import SearchableSelect from '../../../components/ui/SearchableSelect.jsx'
import { cajaChicaController } from '../../cajaChica/controllers/cajaChicaController.js'
import { usuarioController } from '../controllers/usuario.js'
import { toast } from '../../../utils/toast.js'

const MONEDA_OPTIONS = [
  { value: 'PEN', label: 'Soles (PEN)', sublabel: 'S/' },
  { value: 'USD', label: 'Dólares (USD)', sublabel: '$' }
]

export default function CajaChicaManagerModal({ isOpen, onClose, cajaEdit = null, onSuccess }) {
  const isEditing = Boolean(cajaEdit)
  const [usuarios, setUsuarios] = useState([])
  const [identificadorCaja, setIdentificadorCaja] = useState('')
  const [nombre, setNombre] = useState('')
  const [usuarioResponsableId, setUsuarioResponsableId] = useState('')
  const [monedaId, setMonedaId] = useState('PEN')
  const [montoFondoFijo, setMontoFondoFijo] = useState('')
  const [montoInicial, setMontoInicial] = useState('')
  const [montoMaximoGasto, setMontoMaximoGasto] = useState('')
  const [montoMinimoSustento, setMontoMinimoSustento] = useState('')
  const [porcentajeAlerta, setPorcentajeAlerta] = useState('20')
  const [motivo, setMotivo] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    usuarioController.getAll().then((res) => {
      if (res.success) setUsuarios(res.data || [])
    })
    if (cajaEdit) {
      setIdentificadorCaja(cajaEdit.identificador_caja || '')
      setNombre(cajaEdit.nombre || '')
      setUsuarioResponsableId(cajaEdit.usuario_responsable_id || cajaEdit.usuario_id || '')
      setMonedaId(cajaEdit.moneda_id || 'PEN')
      setMontoFondoFijo(String(cajaEdit.monto_fondo_fijo ?? ''))
      setMontoInicial('')
      setMontoMaximoGasto(String(cajaEdit.monto_maximo_gasto ?? '0'))
      setMontoMinimoSustento(String(cajaEdit.monto_minimo_sustento ?? '0'))
      setPorcentajeAlerta(String(cajaEdit.porcentaje_alerta_reposicion ?? '20'))
      setMotivo('')
    } else {
      setIdentificadorCaja('')
      setNombre('')
      setUsuarioResponsableId('')
      setMonedaId('PEN')
      setMontoFondoFijo('')
      setMontoInicial('')
      setMontoMaximoGasto('0')
      setMontoMinimoSustento('0')
      setPorcentajeAlerta('20')
      setMotivo('')
    }
  }, [isOpen, cajaEdit])

  const usuarioOptions = useMemo(
    () =>
      usuarios.map((u) => ({
        value: u.id,
        label: u.nombre_completo || u.nombre || u.usuario,
        sublabel: u.usuario || ''
      })),
    [usuarios]
  )

  const handleConfirm = async () => {
    const idenTrim = identificadorCaja.trim().toUpperCase()
    if (!idenTrim) {
      toast.error('Identificador requerido', 'Ingrese un identificador único de caja chica (ej. CC-001).')
      return
    }
    if (!nombre.trim()) {
      toast.error('Nombre requerido', 'Ingrese el nombre de la caja chica.')
      return
    }
    const fondoNum = Number(montoFondoFijo || 0)
    if (!Number.isFinite(fondoNum) || fondoNum <= 0) {
      toast.error('Fondo fijo inválido', 'El monto de fondo fijo debe ser mayor a 0.')
      return
    }
    const pctNum = Number(porcentajeAlerta || 0)
    if (!Number.isInteger(pctNum) || pctNum < 0 || pctNum > 100) {
      toast.error('Porcentaje inválido', 'El porcentaje de alerta debe ser un entero entre 0 y 100.')
      return
    }

    const payloadBase = {
      identificador_caja: idenTrim,
      nombre: nombre.trim(),
      usuario_responsable_id: usuarioResponsableId || undefined,
      moneda_id: monedaId || 'PEN',
      monto_fondo_fijo: fondoNum,
      monto_maximo_gasto: Number(montoMaximoGasto || 0),
      monto_minimo_sustento: Number(montoMinimoSustento || 0),
      porcentaje_alerta_reposicion: pctNum
    }

    setIsSubmitting(true)
    const res = isEditing
      ? await cajaChicaController.ajustarFondoFijo(cajaEdit.id, {
          ...payloadBase,
          motivo: motivo.trim() || 'Ajuste administrativo desde Manager'
        })
      : await cajaChicaController.crearCaja({
          ...payloadBase,
          monto_inicial: montoInicial !== '' ? Number(montoInicial) : fondoNum
        })
    setIsSubmitting(false)

    if (res.success) {
      toast.success(
        isEditing ? 'Caja chica actualizada' : 'Caja chica creada',
        `Fondo ${idenTrim} guardado correctamente.`
      )
      onSuccess?.()
      onClose()
    } else {
      toast.error('Error al guardar caja chica', res.message)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      variant="modal"
      size="lg"
      title={isEditing ? `Editar Caja Chica · ${cajaEdit?.identificador_caja || ''}` : 'Nueva Caja Chica (Manager)'}
      subtitle="Configuración administrativa de fondo fijo, responsable y políticas operativas"
      confirmText={isEditing ? 'Guardar Cambios' : 'Crear Caja Chica'}
      onConfirm={handleConfirm}
      isProcessing={isSubmitting}
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Identificador Único *</label>
            <input
              type="text"
              value={identificadorCaja}
              onChange={(e) => setIdentificadorCaja(e.target.value.toUpperCase())}
              placeholder="Ej. CC-001"
              maxLength={30}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold uppercase"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nombre *</label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Caja Chica Administración / Tienda 1"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchableSelect
            label="Responsable Asignado"
            options={usuarioOptions}
            value={usuarioResponsableId}
            onChange={setUsuarioResponsableId}
            placeholder="Seleccionar usuario..."
            emptyOptionLabel="-- Usuario actual --"
          />
          <SearchableSelect
            label="Moneda *"
            options={MONEDA_OPTIONS}
            value={monedaId}
            onChange={(v) => setMonedaId(v || 'PEN')}
            allowEmpty={false}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Fondo Fijo *</label>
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
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Fondeo Inicial (Opcional)</label>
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

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
          <p className="font-bold text-slate-600 dark:text-slate-300">Políticas Operativas (R201)</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Tope Máx. por Gasto (0=libre)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoMaximoGasto}
                onChange={(e) => setMontoMaximoGasto(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Mín. Sustento Oblig. (0=opcional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoMinimoSustento}
                onChange={(e) => setMontoMinimoSustento(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">% Alerta Reposición</label>
              <input
                type="number"
                step="1"
                min="0"
                max="100"
                value={porcentajeAlerta}
                onChange={(e) => setPorcentajeAlerta(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
          </div>
        </div>

        {isEditing && (
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Motivo del ajuste</label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej. Cambio de responsable o incremento de fondo..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
        )}
      </div>
    </Modal>
  )
}
